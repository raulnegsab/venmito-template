const express = require('express');
const router = express.Router();
const db = require('../db');

function generateId() {
  const row = db.prepare('SELECT MAX(CAST(id AS INTEGER)) as max_id FROM transactions').get();
  return String((row.max_id || 0) + 1).padStart(4, '0');
}

function parseTx(row) {
  if (!row) return null;
  let items = [];
  try { items = JSON.parse(row.items); } catch {}
  return { ...row, items: Array.isArray(items) ? items : [] };
}

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM transactions ORDER BY id ASC').all().map(parseTx));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Transaction not found' });
  res.json(parseTx(row));
});

router.post('/', (req, res) => {
  const { items, phone, store, date } = req.body;
  const id = generateId();
  const itemsJson = JSON.stringify(Array.isArray(items) ? items : []);
  try {
    db.prepare('INSERT INTO transactions (id, items, phone, store, date) VALUES (?, ?, ?, ?, ?)')
      .run(id, itemsJson, phone || '', store || '', date || '');
    res.status(201).json(parseTx(db.prepare('SELECT * FROM transactions WHERE id = ?').get(id)));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', (req, res) => {
  const { items, phone, store, date } = req.body;
  const exists = db.prepare('SELECT id FROM transactions WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Transaction not found' });

  const itemsJson = JSON.stringify(Array.isArray(items) ? items : []);
  db.prepare('UPDATE transactions SET items=?, phone=?, store=?, date=? WHERE id=?')
    .run(itemsJson, phone || '', store || '', date || '', req.params.id);
  res.json(parseTx(db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id)));
});

router.delete('/:id', (req, res) => {
  const exists = db.prepare('SELECT id FROM transactions WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Transaction not found' });
  db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
  res.status(204).send();
});

module.exports = router;
