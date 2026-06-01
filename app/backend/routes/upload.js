const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const { XMLParser } = require('fast-xml-parser');
const yaml = require('js-yaml');
const db = require('../db');
const { runConsolidation } = require('./consolidate');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// table detection

const TABLE_ALIASES = {
  people: 'people', person: 'people',
  promotions: 'promotions', promotion: 'promotions',
  transactions: 'transactions', transaction: 'transactions',
  transfers: 'transfers', transfer: 'transfers',
  users: 'users', user: 'users',
};

function detectTable(filename) {
  const base = filename.toLowerCase().replace(/\.[^.]+$/, '').trim();
  if (TABLE_ALIASES[base]) return TABLE_ALIASES[base];
  for (const [alias, table] of Object.entries(TABLE_ALIASES)) {
    if (base.includes(alias)) return table;
  }
  return null;
}

// file parsing

// xml tags that should always be treated as arrays
const ARRAY_TAGS = new Set([
  'person', 'promotion', 'transaction', 'transfer', 'user',
  'item', 'device', 'row', 'record',
]);

function extractXmlRecords(parsed) {
  const rootKeys = Object.keys(parsed).filter(k => !k.startsWith('?'));
  if (!rootKeys.length) return [];
  const root = parsed[rootKeys[0]];

  if (Array.isArray(root)) return root;
  if (typeof root !== 'object' || root === null) return [parsed];

  for (const val of Object.values(root)) {
    if (Array.isArray(val) && val.length > 0) return val;
  }

  for (const val of Object.values(root)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const nested of Object.values(val)) {
        if (Array.isArray(nested) && nested.length > 0) return nested;
      }
    }
  }

  return [root];
}

function parseFile(buffer, ext) {
  const e = ext.toLowerCase().replace(/^\./, '');

  if (e === 'json') {
    const data = JSON.parse(buffer.toString('utf8'));
    return Array.isArray(data) ? data : [data];
  }

  if (e === 'yml' || e === 'yaml') {
    const data = yaml.load(buffer.toString('utf8'));
    return Array.isArray(data) ? data : [data];
  }

  if (e === 'xml') {
    const parser = new XMLParser({
      ignoreAttributes: true,
      parseTagValue: true,
      trimValues: true,
      isArray: (name) => ARRAY_TAGS.has(name.toLowerCase()),
    });
    const parsed = parser.parse(buffer.toString('utf8'));
    return extractXmlRecords(parsed);
  }

  if (e === 'csv' || e === 'xls' || e === 'xlsx') {
    const wb = xlsx.read(buffer, { type: 'buffer', cellDates: false, raw: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return xlsx.utils.sheet_to_json(ws, { defval: '' });
  }

  throw new Error(`Unsupported file extension: .${e}`);
}

// field helpers

function toArray(val) {
  if (Array.isArray(val)) return val.map(String);
  if (!val && val !== 0) return [];
  if (typeof val === 'string') {
    const t = val.trim();
    if (!t) return [];
    if (t.startsWith('[')) { try { return JSON.parse(t); } catch {} }
    return t.split(/[,|]+/).map(s => s.trim()).filter(Boolean);
  }
  // xml devices may come as { device: ['Android', 'iOS'] } or { device: 'Android' }
  if (typeof val === 'object') {
    const first = Object.values(val)[0];
    return Array.isArray(first) ? first.map(String) : [String(first)].filter(Boolean);
  }
  return [String(val)];
}

function toLocation(raw) {
  if (raw.location && typeof raw.location === 'object') {
    const l = raw.location;
    return { City: l.City || l.city || '', Country: l.Country || l.country || '' };
  }
  if (raw.location && typeof raw.location === 'string') {
    const parts = raw.location.split(',').map(s => s.trim());
    return { City: parts[0] || '', Country: parts[1] || '' };
  }
  return {
    City: raw.city || raw.City || raw.location_city || '',
    Country: raw.country || raw.Country || raw.location_country || '',
  };
}

function toTransactionItems(raw) {
  let arr = [];

  if (Array.isArray(raw.items)) {
    arr = raw.items;
  } else if (typeof raw.items === 'string') {
    try { arr = JSON.parse(raw.items); } catch {}
  } else if (raw.items && typeof raw.items === 'object') {
    // xml wraps items: { item: [{...}] } or { item: {...} }
    const itemVal = raw.items.item;
    arr = Array.isArray(itemVal) ? itemVal : itemVal ? [itemVal] : [];
  }

  return arr.map(i => ({
    item:           String(i.item || i.name || i.description || '').trim(),
    price:          parseFloat(i.price) || 0,
    price_per_item: parseFloat(i.price_per_item || i.unit_price || i.unitPrice) || 0,
    quantity:       parseInt(i.quantity || i.qty) || 1,
  }));
}

// normalizers

const normalizers = {
  people: (r) => ({
    first_name: String(r.first_name || r.firstName || '').trim(),
    last_name:  String(r.last_name  || r.lastName  || '').trim(),
    telephone:  String(r.telephone  || r.phone     || '').trim(),
    email:      String(r.email || '').toLowerCase().trim(),
    devices:    JSON.stringify(toArray(r.devices || r.device)),
    location:   JSON.stringify(toLocation(r)),
    dob:        String(r.dob || r.date_of_birth || '').trim(),
  }),

  promotions: (r) => ({
    client_email:   String(r.client_email || r.email || '').toLowerCase().trim(),
    telephone:      String(r.telephone || r.phone || '').trim(),
    promotion:      String(r.promotion  || '').trim(),
    responded:      String(r.responded  || 'Pending').trim(),
    promotion_date: String(r.promotion_date || r.date || '').trim(),
  }),

  transactions: (r) => ({
    items: JSON.stringify(toTransactionItems(r)),
    phone: String(r.phone || r.telephone || '').trim(),
    store: String(r.store || '').trim(),
    date:  String(r.date  || '').trim(),
  }),

  transfers: (r) => ({
    sender_id:    String(r.sender_id    || r.sender    || '').trim(),
    recipient_id: String(r.recipient_id || r.recipient || '').trim(),
    amount:       parseFloat(r.amount) || 0,
    date:         String(r.date || '').trim(),
  }),

  users: (r) => ({
    name:  String(r.name || `${r.first_name || ''} ${r.last_name || ''}`.trim() || '').trim(),
    email: String(r.email || '').toLowerCase().trim(),
  }),
};

// duplicate checks

const dupChecks = {
  // skip dedup when email is blank — every empty row would collide otherwise
  people: (r) => r.email
    ? db.prepare('SELECT id FROM people WHERE email = ?').get(r.email)
    : null,

  promotions: (r) => db.prepare(
    'SELECT id FROM promotions WHERE client_email=? AND telephone=? AND promotion=? AND responded=? AND promotion_date=?'
  ).get(r.client_email, r.telephone, r.promotion, r.responded, r.promotion_date),

  // include items JSON so same store/date with a different basket isn't treated as duplicate
  transactions: (r) => db.prepare(
    'SELECT id FROM transactions WHERE items=? AND phone=? AND store=? AND date=?'
  ).get(r.items, r.phone, r.store, r.date),

  transfers: (r) => db.prepare(
    'SELECT id FROM transfers WHERE sender_id=? AND recipient_id=? AND amount=? AND date=?'
  ).get(r.sender_id, r.recipient_id, r.amount, r.date),

  users: (r) => db.prepare('SELECT id FROM users WHERE email = ?').get(r.email),
};

// validators

const validators = {
  people:       () => undefined,
  promotions:   () => undefined,
  transactions: () => undefined,
  transfers:    () => undefined,
  users:        (r) => { if (!r.email) return 'missing email'; if (!r.name) return 'missing name'; },
};

// id generator

function nextId(table) {
  const row = db.prepare(`SELECT MAX(CAST(id AS INTEGER)) as m FROM ${table}`).get();
  return String((row.m || 0) + 1).padStart(4, '0');
}

// inserters

const inserters = {
  people: (r) => {
    db.prepare('INSERT INTO people (id,first_name,last_name,telephone,email,devices,location,dob) VALUES (?,?,?,?,?,?,?,?)')
      .run(nextId('people'), r.first_name, r.last_name, r.telephone, r.email, r.devices, r.location, r.dob);
  },
  promotions: (r) => {
    db.prepare('INSERT INTO promotions (id,client_email,telephone,promotion,responded,promotion_date) VALUES (?,?,?,?,?,?)')
      .run(nextId('promotions'), r.client_email, r.telephone, r.promotion, r.responded, r.promotion_date);
  },
  transactions: (r) => {
    db.prepare('INSERT INTO transactions (id,items,phone,store,date) VALUES (?,?,?,?,?)')
      .run(nextId('transactions'), r.items, r.phone, r.store, r.date);
  },
  transfers: (r) => {
    db.prepare('INSERT INTO transfers (id,sender_id,recipient_id,amount,date) VALUES (?,?,?,?,?)')
      .run(nextId('transfers'), r.sender_id, r.recipient_id, r.amount, r.date);
  },
  users: (r) => {
    db.prepare('INSERT INTO users (name,email) VALUES (?,?)').run(r.name, r.email);
  },
};

// skip reason

function buildSkipReason(table, row, rowNum) {
  switch (table) {
    case 'people':
      return `Row ${rowNum}: email "${row.email}" already exists`;
    case 'promotions':
      return `Row ${rowNum}: exact match — email="${row.client_email}", telephone="${row.telephone}", promotion="${row.promotion}", date="${row.promotion_date}"`;
    case 'transactions':
      return `Row ${rowNum}: exact match — store="${row.store}", phone="${row.phone}", date="${row.date}"`;
    case 'transfers':
      return `Row ${rowNum}: exact match — sender="${row.sender_id}", recipient="${row.recipient_id}", amount=${row.amount}, date="${row.date}"`;
    case 'users':
      return `Row ${rowNum}: email "${row.email}" already exists`;
    default:
      return `Row ${rowNum}: duplicate`;
  }
}

// upload endpoint

router.post('/', (req, res) => {
  upload.single('file')(req, res, (multerErr) => {
    if (multerErr) {
      console.error('[upload] multer error:', multerErr.message);
      return res.status(400).json({ error: `File error: ${multerErr.message}` });
    }
    handleUpload(req, res);
  });
});

function handleUpload(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file provided. Make sure the field name is "file".' });

  console.log(`[upload] received: ${req.file.originalname} (${req.file.size} bytes)`);

  const { originalname, buffer } = req.file;
  const ext = (originalname.split('.').pop() || '').toLowerCase();
  const table = detectTable(originalname);

  if (!table) {
    return res.status(400).json({
      error: `Cannot determine table from "${originalname}". Name the file after a table: people, promotions, transactions, transfers, users.`,
    });
  }

  let rawRows;
  try {
    rawRows = parseFile(buffer, ext);
  } catch (err) {
    return res.status(400).json({ error: `Parse error: ${err.message}` });
  }

  if (!rawRows.length) {
    return res.json({ table, inserted: 0, skipped: 0, errors: ['File contains no records.'] });
  }

  const result = { table, inserted: 0, skipped: 0, errors: [], skipReasons: [] };
  const normalize  = normalizers[table];
  const validate   = validators[table];
  const isDup      = dupChecks[table];
  const insert     = inserters[table];

  const run = db.transaction(() => {
    for (let i = 0; i < rawRows.length; i++) {
      try {
        const row = normalize(rawRows[i]);
        const validErr = validate(row);
        if (validErr) { result.errors.push(`Row ${i + 1}: ${validErr}`); continue; }
        if (isDup(row)) {
          result.skipped++;
          if (result.skipReasons.length < 5) {
            result.skipReasons.push(buildSkipReason(table, row, i + 1));
          }
          continue;
        }
        insert(row);
        result.inserted++;
      } catch (err) {
        result.errors.push(`Row ${i + 1}: ${err.message}`);
      }
    }
  });

  try {
    run();
    console.log(`[upload] done — table: ${result.table}, inserted: ${result.inserted}, skipped: ${result.skipped}, errors: ${result.errors.length}`);

    try {
      result.consolidation = runConsolidation('upload');
    } catch (ce) {
      console.error('[upload] consolidation error (non-fatal):', ce.message);
    }

    res.json(result);
  } catch (err) {
    console.error('[upload] transaction error:', err.message);
    res.status(500).json({ error: `Import failed: ${err.message}` });
  }
}

module.exports = router;
