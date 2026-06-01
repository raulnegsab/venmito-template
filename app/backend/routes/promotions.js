const express = require('express');
const router = express.Router();
const db = require('../db');

function generateId() {
  const row = db.prepare('SELECT MAX(CAST(id AS INTEGER)) as max_id FROM promotions').get();
  return String((row.max_id || 0) + 1).padStart(4, '0');
}

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM promotions ORDER BY id ASC').all();
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM promotions WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Promotion not found' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { client_email, telephone, promotion, responded, promotion_date } = req.body;
  if (!client_email) return res.status(400).json({ error: 'client_email is required' });

  const id = generateId();
  try {
    db.prepare(
      'INSERT INTO promotions (id, client_email, telephone, promotion, responded, promotion_date) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, client_email, telephone || '', promotion || '', responded || 'Pending', promotion_date || '');
    res.status(201).json(db.prepare('SELECT * FROM promotions WHERE id = ?').get(id));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', (req, res) => {
  const { client_email, telephone, promotion, responded, promotion_date } = req.body;
  if (!client_email) return res.status(400).json({ error: 'client_email is required' });

  const exists = db.prepare('SELECT id FROM promotions WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Promotion not found' });

  db.prepare(
    'UPDATE promotions SET client_email=?, telephone=?, promotion=?, responded=?, promotion_date=? WHERE id=?'
  ).run(client_email, telephone || '', promotion || '', responded || 'Pending', promotion_date || '', req.params.id);
  res.json(db.prepare('SELECT * FROM promotions WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const exists = db.prepare('SELECT id FROM promotions WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Promotion not found' });
  db.prepare('DELETE FROM promotions WHERE id = ?').run(req.params.id);
  res.status(204).send();
});

module.exports = router;
