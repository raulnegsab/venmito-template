const express = require('express');
const router = express.Router();
const db = require('../db');

function runConsolidation(triggerSource = 'manual') {
  const people       = db.prepare('SELECT * FROM people').all();
  const promotions   = db.prepare('SELECT * FROM promotions').all();
  const transactions = db.prepare('SELECT * FROM transactions').all();
  const transfers    = db.prepare('SELECT * FROM transfers').all();

  const promosByEmail = new Map();
  const promosByPhone = new Map();
  for (const p of promotions) {
    const email = (p.client_email || '').toLowerCase().trim();
    const phone = (p.telephone || '').trim();
    if (email) {
      if (!promosByEmail.has(email)) promosByEmail.set(email, []);
      promosByEmail.get(email).push(p);
    }
    if (phone) {
      if (!promosByPhone.has(phone)) promosByPhone.set(phone, []);
      promosByPhone.get(phone).push(p);
    }
  }

  const txByPhone = new Map();
  for (const tx of transactions) {
    const phone = (tx.phone || '').trim();
    if (phone) {
      if (!txByPhone.has(phone)) txByPhone.set(phone, []);
      txByPhone.get(phone).push(tx);
    }
  }

  const sentByPersonId     = new Map();
  const receivedByPersonId = new Map();
  for (const t of transfers) {
    if (t.sender_id) {
      if (!sentByPersonId.has(t.sender_id)) sentByPersonId.set(t.sender_id, []);
      sentByPersonId.get(t.sender_id).push(t);
    }
    if (t.recipient_id) {
      if (!receivedByPersonId.has(t.recipient_id)) receivedByPersonId.set(t.recipient_id, []);
      receivedByPersonId.get(t.recipient_id).push(t);
    }
  }

  const consolidated = [];
  const linkedPromoIds = new Set();
  const linkedTxIds    = new Set();

  for (const person of people) {
    const email = (person.email || '').toLowerCase().trim();
    const phone = (person.telephone || '').trim();

    const promoSet = new Map();
    for (const p of (email ? promosByEmail.get(email) || [] : [])) promoSet.set(p.id, p);
    for (const p of (phone ? promosByPhone.get(phone) || [] : [])) promoSet.set(p.id, p);
    const matchedPromos = Array.from(promoSet.values());
    matchedPromos.forEach(p => linkedPromoIds.add(p.id));

    const matchedTxs = phone ? (txByPhone.get(phone) || []) : [];
    matchedTxs.forEach(tx => linkedTxIds.add(tx.id));

    const sentTransfers     = sentByPersonId.get(person.id)     || [];
    const receivedTransfers = receivedByPersonId.get(person.id) || [];

    // flag promotions where the stored phone doesn't match the person's phone
    const inconsistencies = [];
    if (email && phone) {
      for (const promo of (promosByEmail.get(email) || [])) {
        const promoPhone = (promo.telephone || '').trim();
        if (promoPhone && promoPhone !== phone) {
          inconsistencies.push(
            `Phone mismatch in promotion ${promo.id} — people: "${phone}", promotion: "${promoPhone}"`
          );
        }
      }
    }

    consolidated.push({
      id:                    person.id,
      person_id:             person.id,
      first_name:            person.first_name || '',
      last_name:             person.last_name  || '',
      email,
      telephone:             phone,
      dob:                   person.dob || '',
      devices:               person.devices   || '[]',
      location:              person.location  || '{}',
      promotion_ids:         JSON.stringify(matchedPromos.map(p => p.id)),
      transaction_ids:       JSON.stringify(matchedTxs.map(tx => tx.id)),
      sent_transfer_ids:     JSON.stringify(sentTransfers.map(t => t.id)),
      received_transfer_ids: JSON.stringify(receivedTransfers.map(t => t.id)),
      has_inconsistencies:   inconsistencies.length > 0 ? 1 : 0,
      inconsistency_notes:   JSON.stringify(inconsistencies),
    });
  }

  // orphaned promotions (no matching person)
  let orphanedPromos = 0;
  for (const promo of promotions) {
    if (linkedPromoIds.has(promo.id)) continue;
    orphanedPromos++;

    consolidated.push({
      id:                    `orphan_promo_${promo.id}`,
      person_id:             null,
      first_name:            '',
      last_name:             '',
      email:                 (promo.client_email || '').toLowerCase().trim(),
      telephone:             (promo.telephone || '').trim(),
      dob:                   '',
      devices:               '[]',
      location:              '{}',
      promotion_ids:         JSON.stringify([promo.id]),
      transaction_ids:       '[]',
      sent_transfer_ids:     '[]',
      received_transfer_ids: '[]',
      has_inconsistencies:   0,
      inconsistency_notes:   '[]',
    });
  }

  // orphaned transactions (no matching person)
  let orphanedTxs = 0;
  for (const tx of transactions) {
    if (linkedTxIds.has(tx.id)) continue;
    orphanedTxs++;

    consolidated.push({
      id:                    `orphan_tx_${tx.id}`,
      person_id:             null,
      first_name:            '',
      last_name:             '',
      email:                 '',
      telephone:             (tx.phone || '').trim(),
      dob:                   '',
      devices:               '[]',
      location:              '{}',
      promotion_ids:         '[]',
      transaction_ids:       JSON.stringify([tx.id]),
      sent_transfer_ids:     '[]',
      received_transfer_ids: '[]',
      has_inconsistencies:   0,
      inconsistency_notes:   '[]',
    });
  }

  const upsert = db.prepare(`
    INSERT OR REPLACE INTO consolidated_entities
    (id, person_id, first_name, last_name, email, telephone, dob,
     devices, location, promotion_ids, transaction_ids, sent_transfer_ids, received_transfer_ids,
     has_inconsistencies, inconsistency_notes, last_consolidated)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, CURRENT_TIMESTAMP)
  `);

  db.transaction(() => {
    db.prepare('DELETE FROM consolidated_entities').run();
    for (const e of consolidated) {
      upsert.run(
        e.id, e.person_id,
        e.first_name, e.last_name,
        e.email, e.telephone, e.dob,
        e.devices, e.location,
        e.promotion_ids, e.transaction_ids,
        e.sent_transfer_ids, e.received_transfer_ids,
        e.has_inconsistencies, e.inconsistency_notes
      );
    }
  })();

  const stats = {
    entities_total:            consolidated.length,
    people_matched:            people.length,
    promotions_linked:         linkedPromoIds.size,
    transactions_linked:       linkedTxIds.size,
    sent_transfers_linked:     transfers.filter(t => sentByPersonId.has(t.sender_id)).length,
    received_transfers_linked: transfers.filter(t => receivedByPersonId.has(t.recipient_id)).length,
    orphaned_promotions:       orphanedPromos,
    orphaned_transactions:     orphanedTxs,
    trigger_source:            triggerSource,
  };

  db.prepare(`
    INSERT INTO consolidation_log
    (entities_total, people_matched, promotions_linked, transactions_linked,
     sent_transfers_linked, received_transfers_linked, orphaned_promotions, orphaned_transactions, trigger_source)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(
    stats.entities_total, stats.people_matched,
    stats.promotions_linked, stats.transactions_linked,
    stats.sent_transfers_linked, stats.received_transfers_linked,
    stats.orphaned_promotions, stats.orphaned_transactions,
    stats.trigger_source
  );

  console.log(`[consolidate] done — entities: ${stats.entities_total}, linked promos: ${stats.promotions_linked}, linked txs: ${stats.transactions_linked}, orphaned: ${orphanedPromos + orphanedTxs}`);

  return stats;
}

// routes

router.post('/', (req, res) => {
  try {
    const stats = runConsolidation('manual');
    res.json({ success: true, ...stats });
  } catch (err) {
    console.error('[consolidate] error:', err.message);
    res.status(500).json({ error: `Consolidation failed: ${err.message}` });
  }
});

router.get('/entities', (req, res) => {
  const rows = db.prepare('SELECT * FROM consolidated_entities ORDER BY last_consolidated DESC').all();
  const entities = rows.map(e => ({
    ...e,
    promotion_ids:         JSON.parse(e.promotion_ids         || '[]'),
    transaction_ids:       JSON.parse(e.transaction_ids       || '[]'),
    sent_transfer_ids:     JSON.parse(e.sent_transfer_ids     || '[]'),
    received_transfer_ids: JSON.parse(e.received_transfer_ids || '[]'),
    inconsistency_notes:   JSON.parse(e.inconsistency_notes   || '[]'),
    devices:               JSON.parse(e.devices               || '[]'),
    location:              JSON.parse(e.location              || '{}'),
    has_inconsistencies:   Boolean(e.has_inconsistencies),
  }));
  res.json(entities);
});

router.get('/log', (req, res) => {
  const log = db.prepare('SELECT * FROM consolidation_log ORDER BY run_at DESC LIMIT 50').all();
  res.json(log);
});

module.exports = { router, runConsolidation };
