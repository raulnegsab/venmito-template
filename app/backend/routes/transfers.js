const express = require('express');
const router = express.Router();
const db = require('../db');

function generateId() {
  const row = db.prepare('SELECT MAX(CAST(id AS INTEGER)) as max_id FROM transfers').get();
  return String((row.max_id || 0) + 1).padStart(4, '0');
}

const enrichSql = `
  SELECT t.*,
    sp.email AS sender_email,
    rp.email AS recipient_email
  FROM transfers t
  LEFT JOIN people sp ON CAST(sp.id AS INTEGER) = CAST(t.sender_id AS INTEGER)
  LEFT JOIN people rp ON CAST(rp.id AS INTEGER) = CAST(t.recipient_id AS INTEGER)
`;

router.get('/', (req, res) => {
  res.json(db.prepare(`${enrichSql} ORDER BY t.id ASC`).all());
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`${enrichSql} WHERE t.id = ?`).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Transfer not found' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { sender_id, recipient_id, amount, date } = req.body;
  if (!sender_id || !recipient_id) {
    return res.status(400).json({ error: 'sender_id and recipient_id are required' });
  }
  const id = generateId();
  try {
    db.prepare('INSERT INTO transfers (id, sender_id, recipient_id, amount, date) VALUES (?, ?, ?, ?, ?)')
      .run(id, sender_id, recipient_id, parseFloat(amount) || 0, date || '');
    res.status(201).json(db.prepare(`${enrichSql} WHERE t.id = ?`).get(id));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', (req, res) => {
  const { sender_id, recipient_id, amount, date } = req.body;
  if (!sender_id || !recipient_id) {
    return res.status(400).json({ error: 'sender_id and recipient_id are required' });
  }
  const exists = db.prepare('SELECT id FROM transfers WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Transfer not found' });

  db.prepare('UPDATE transfers SET sender_id=?, recipient_id=?, amount=?, date=? WHERE id=?')
    .run(sender_id, recipient_id, parseFloat(amount) || 0, date || '', req.params.id);
  res.json(db.prepare(`${enrichSql} WHERE t.id = ?`).get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const exists = db.prepare('SELECT id FROM transfers WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Transfer not found' });
  db.prepare('DELETE FROM transfers WHERE id = ?').run(req.params.id);
  res.status(204).send();
});

module.exports = router;
