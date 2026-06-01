const express = require('express');
const router = express.Router();
const db = require('../db');

function safeParseItems(raw) {
  try { return JSON.parse(raw) || []; } catch { return []; }
}

// returns IDs rejected in fraud_history for the given target type
function rejectedIds(target) {
  return new Set(
    db.prepare("SELECT record_id FROM fraud_history WHERE target=? AND decision='rejected'")
      .all(target).map(r => r.record_id)
  );
}

// Excel serial → ms since Unix epoch (days since Dec 30 1899, with leap-year bug offset)
function excelSerialToMs(n) {
  const v = parseFloat(n);
  if (isNaN(v) || v < 1 || v > 2958465) return null;
  return Math.round((v - 25569) * 86400000);
}

// Unified date → ms (handles ISO, DD/MM/YYYY, and Excel serial numbers)
function toTimestamp(str) {
  if (str === null || str === undefined || str === '') return null;
  const s = String(str).trim();
  if (!s) return null;

  // Pure number → Excel serial
  if (/^\d+(\.\d+)?$/.test(s)) {
    const ms = excelSerialToMs(s);
    if (ms !== null) return ms;
  }

  // ISO and other formats the JS Date constructor handles
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.getTime();

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const d2 = new Date(`${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`);
    if (!isNaN(d2.getTime())) return d2.getTime();
  }

  return null;
}

function parseDateToYearMonth(str) {
  const ms = toTimestamp(str);
  if (ms === null) return null;
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

router.get('/promotion-trends', (req, res) => {
  const promotions    = db.prepare('SELECT * FROM promotions').all();
  const people        = db.prepare('SELECT * FROM people').all();
  const _rejTx = rejectedIds('transaction');
  const transactions  = db.prepare('SELECT * FROM transactions').all()
    .filter(tx => !_rejTx.has(tx.id))
    .map(tx => ({ ...tx, items: safeParseItems(tx.items) }));

  const personByEmail = new Map();
  const personByPhone = new Map();
  for (const p of people) {
    if (p.email)     personByEmail.set(p.email.toLowerCase().trim(), p);
    if (p.telephone) personByPhone.set(p.telephone.trim(), p);
  }

  const txByPhone = new Map();
  for (const tx of transactions) {
    if (!tx.phone) continue;
    if (!txByPhone.has(tx.phone)) txByPhone.set(tx.phone, []);
    txByPhone.get(tx.phone).push(tx);
  }

  const enriched = promotions.map(promo => {
    const email = (promo.client_email || '').toLowerCase().trim();
    const phone = (promo.telephone || '').trim();

    const person =
      (email && personByEmail.get(email)) ||
      (phone && personByPhone.get(phone)) ||
      null;

    let postTx = [];
    if (person?.telephone) {
      const all      = txByPhone.get(person.telephone) || [];
      const promoTs  = toTimestamp(promo.promotion_date);
      postTx = promoTs === null
        ? all
        : all.filter(tx => {
            const txTs = toTimestamp(tx.date);
            return txTs === null || txTs >= promoTs;
          });
    }

    return { promo, person, transactions: postTx };
  });

  const txRevenue = (txList) =>
    txList.reduce((s, tx) => s + tx.items.reduce((si, i) => si + (i.price || 0), 0), 0);

  const summary = {
    total:       promotions.length,
    responded:   promotions.filter(p => p.responded === 'Yes').length,
    converted:   enriched.filter(e => e.transactions.length > 0).length,
    linked:      enriched.filter(e => e.person !== null).length,
    revenue:     +enriched.reduce((s, e) => s + txRevenue(e.transactions), 0).toFixed(2),
  };

  const campaignMap = new Map();
  for (const { promo, transactions } of enriched) {
    const name = promo.promotion?.trim() || '(unnamed)';
    if (!campaignMap.has(name)) {
      campaignMap.set(name, { promotion: name, sent: 0, responded: 0, converted: 0, revenue: 0 });
    }
    const row = campaignMap.get(name);
    row.sent++;
    if (promo.responded === 'Yes') row.responded++;
    if (transactions.length > 0) {
      row.converted++;
      row.revenue += txRevenue(transactions);
    }
  }
  const byPromotion = Array.from(campaignMap.values())
    .map(r => ({ ...r, revenue: +r.revenue.toFixed(2) }))
    .sort((a, b) => b.revenue - a.revenue);

  const itemMap = new Map();
  for (const { transactions } of enriched) {
    for (const tx of transactions) {
      for (const item of tx.items) {
        const key = (item.item || '').trim() || '(unknown)';
        if (!itemMap.has(key)) itemMap.set(key, { item: key, quantity: 0, revenue: 0, orders: 0 });
        const row = itemMap.get(key);
        row.quantity += item.quantity || 1;
        row.revenue  += item.price || 0;
        row.orders++;
      }
    }
  }
  const topItems = Array.from(itemMap.values())
    .map(r => ({ ...r, revenue: +r.revenue.toFixed(2) }))
    .sort((a, b) => b.revenue - a.revenue);

  res.json({ summary, byPromotion, topItems });
});

// quarterly items

router.get('/quarterly-items', (req, res) => {
  const transactions = db.prepare('SELECT * FROM transactions').all()
    .map(tx => ({ ...tx, items: safeParseItems(tx.items) }));

  const quarterMap = new Map(); // key: "2024-Q1"

  for (const tx of transactions) {
    const parsed = parseDateToYearMonth(tx.date);
    if (!parsed) continue;

    const { year, month } = parsed;
    const q   = Math.ceil(month / 3);
    const key = `${year}-Q${q}`;

    if (!quarterMap.has(key)) {
      quarterMap.set(key, {
        quarter:       `Q${q} ${year}`,
        year,
        q,
        itemMap:       new Map(),
        total_revenue: 0,
        total_transactions: 0,
      });
    }

    const qData = quarterMap.get(key);
    qData.total_transactions++;

    for (const item of tx.items) {
      const name = (item.item || '').trim() || '(unknown)';
      if (!qData.itemMap.has(name)) {
        qData.itemMap.set(name, { item: name, quantity: 0, orders: 0, revenue: 0 });
      }
      const row      = qData.itemMap.get(name);
      row.quantity  += item.quantity || 1;
      row.revenue   += item.price    || 0;
      row.orders++;
      qData.total_revenue += item.price || 0;
    }
  }

  const quarters = Array.from(quarterMap.values())
    .map(({ quarter, year, q, itemMap, total_revenue, total_transactions }) => ({
      quarter,
      year,
      q,
      total_revenue:       +total_revenue.toFixed(2),
      total_transactions,
      items: Array.from(itemMap.values())
        .map(r => ({ ...r, revenue: +r.revenue.toFixed(2) }))
        .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
        .map((item, i) => ({ ...item, rank: i + 1 })),
    }))
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.q - b.q);

  res.json({ quarters });
});

// item popularity by age group

const AGE_GROUPS = ['Under 18', '18–24', '25–34', '35–44', '45–54', '55–64', '65+'];

function ageGroup(age) {
  if (age < 18) return 'Under 18';
  if (age < 25) return '18–24';
  if (age < 35) return '25–34';
  if (age < 45) return '35–44';
  if (age < 55) return '45–54';
  if (age < 65) return '55–64';
  return '65+';
}

router.get('/item-popularity-by-age', (req, res) => {
  const people = db.prepare('SELECT * FROM people').all();
  const transactions = db.prepare('SELECT * FROM transactions').all()
    .map(tx => ({ ...tx, items: safeParseItems(tx.items) }));

  const personByPhone = new Map(); // need dob for age calculation
  for (const p of people) {
    if (p.telephone) personByPhone.set(p.telephone.trim(), p);
  }

  const yearMap = new Map();
  let totalLinked = 0;

  for (const tx of transactions) {
    const txDate = parseDateToYearMonth(tx.date);
    if (!txDate) continue;

    const phone  = (tx.phone || '').trim();
    const person = phone ? personByPhone.get(phone) : null;
    if (!person?.dob) continue;

    const birthDate = parseDateToYearMonth(person.dob);
    if (!birthDate) continue;

    const age = txDate.year - birthDate.year;
    if (age < 0 || age > 120) continue;

    const group = ageGroup(age);
    const year  = txDate.year;
    totalLinked++;

    if (!yearMap.has(year)) yearMap.set(year, new Map());
    const agMap = yearMap.get(year);

    if (!agMap.has(group)) agMap.set(group, new Map());
    const itemMap = agMap.get(group);

    for (const item of tx.items) {
      const name = (item.item || '').trim() || '(unknown)';
      if (!itemMap.has(name)) itemMap.set(name, { item: name, quantity: 0, orders: 0, revenue: 0 });
      const row   = itemMap.get(name);
      row.quantity += item.quantity || 1;
      row.revenue  += item.price    || 0;
      row.orders++;
    }
  }

  const years = Array.from(yearMap.entries())
    .map(([year, agMap]) => ({
      year,
      ageGroups: AGE_GROUPS
        .filter(g => agMap.has(g))
        .map(g => {
          const items = Array.from(agMap.get(g).values())
            .map(r => ({ ...r, revenue: +r.revenue.toFixed(2) }))
            .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
            .map((item, i) => ({ ...item, rank: i + 1 }));
          return {
            group:         g,
            total_revenue: +items.reduce((s, i) => s + i.revenue, 0).toFixed(2),
            total_orders:   items.reduce((s, i) => s + i.orders,  0),
            items,
          };
        }),
    }))
    .sort((a, b) => a.year - b.year);

  res.json({ years, total_linked: totalLinked });
});

// transfer activity

router.get('/transfer-activity', (req, res) => {
  const { from, to } = req.query;
  const fromTs = from ? toTimestamp(from) : null;
  const toTs   = to   ? toTimestamp(to)   : null;

  const _rejTf = rejectedIds('transfer');
  let transfers = db.prepare('SELECT * FROM transfers').all()
    .filter(t => !_rejTf.has(t.id));
  if (fromTs !== null || toTs !== null) {
    transfers = transfers.filter(t => {
      const ts = toTimestamp(t.date);
      if (ts === null) return true;
      if (fromTs !== null && ts < fromTs)              return false;
      if (toTs   !== null && ts > toTs + 86_399_999)   return false;
      return true;
    });
  }

  const people = db.prepare('SELECT id, first_name, last_name, email FROM people').all();

  // index by both '0926' and '926' so padded IDs match transfers
  const personByNormId = new Map();
  for (const p of people) {
    personByNormId.set(p.id, p);
    personByNormId.set(String(parseInt(p.id, 10)), p);
  }

  const activityMap = new Map();

  function entry(id) {
    if (!activityMap.has(id)) {
      const p = personByNormId.get(id) ?? personByNormId.get(String(parseInt(id, 10))) ?? null;
      activityMap.set(id, {
        person_id:      id,
        name:           p ? `${p.first_name} ${p.last_name}`.trim() : '',
        email:          p?.email || '',
        known:          !!p,
        sent_count:     0,
        sent_total:     0,
        received_count: 0,
        received_total: 0,
      });
    }
    return activityMap.get(id);
  }

  for (const t of transfers) {
    const s = entry(t.sender_id);
    s.sent_count++;
    s.sent_total += t.amount || 0;

    const r = entry(t.recipient_id);
    r.received_count++;
    r.received_total += t.amount || 0;
  }

  const bilateral = Array.from(activityMap.values())
    .filter(p => p.sent_count > 0 && p.received_count > 0)
    .map(p => ({
      person_id:      p.person_id,
      name:           p.name,
      email:          p.email,
      known:          p.known,
      sent_count:     p.sent_count,
      sent_total:     +p.sent_total.toFixed(2),
      received_count: p.received_count,
      received_total: +p.received_total.toFixed(2),
      total_count:    p.sent_count + p.received_count,
      total_volume:   +(p.sent_total + p.received_total).toFixed(2),
      net_flow:       +(p.sent_total - p.received_total).toFixed(2),
    }))
    .sort((a, b) => b.total_count - a.total_count || b.total_volume - a.total_volume);

  const summary = {
    bilateral_count:    bilateral.length,
    total_participants: activityMap.size,
    total_transfers:    transfers.length,
    total_volume:       +transfers.reduce((s, t) => s + (t.amount || 0), 0).toFixed(2),
  };

  res.json({ people: bilateral, summary });
});

// best seller by store

const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December'];

router.get('/best-seller-by-store', (req, res) => {
  const transactions = db.prepare('SELECT * FROM transactions').all()
    .map(tx => ({ ...tx, items: safeParseItems(tx.items) }));

  const dataMap = new Map();

  for (const tx of transactions) {
    const parsed = parseDateToYearMonth(tx.date);
    if (!parsed || !tx.items.length) continue;

    const { year, month } = parsed;
    const store = (tx.store || '').trim() || '(unknown)';

    if (!dataMap.has(year))          dataMap.set(year, new Map());
    const yearMap = dataMap.get(year);
    if (!yearMap.has(month))         yearMap.set(month, new Map());
    const monthMap = yearMap.get(month);
    if (!monthMap.has(store))        monthMap.set(store, new Map());
    const storeMap = monthMap.get(store);

    for (const item of tx.items) {
      const name = (item.item || '').trim() || '(unknown)';
      if (!storeMap.has(name)) storeMap.set(name, { item: name, revenue: 0, quantity: 0, orders: 0 });
      const row    = storeMap.get(name);
      row.revenue  += item.price    || 0;
      row.quantity += item.quantity || 1;
      row.orders++;
    }
  }

  const years = Array.from(dataMap.entries())
    .map(([year, yearMap]) => {
      const storeSet = new Set();
      for (const monthMap of yearMap.values())
        for (const store of monthMap.keys()) storeSet.add(store);
      const stores = Array.from(storeSet).sort();

      const months = Array.from(yearMap.entries())
        .map(([month, monthMap]) => {
          const by_store = {};
          for (const [store, storeMap] of monthMap.entries()) {
            const best = Array.from(storeMap.values())
              .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)[0];
            by_store[store] = {
              best_item: best.item,
              revenue:   +best.revenue.toFixed(2),
              quantity:  best.quantity,
              orders:    best.orders,
            };
          }
          return { month, month_name: MONTH_NAMES[month - 1], by_store };
        })
        .sort((a, b) => a.month - b.month);

      return { year, stores, months };
    })
    .sort((a, b) => a.year - b.year);

  res.json({ years });
});

module.exports = router;
