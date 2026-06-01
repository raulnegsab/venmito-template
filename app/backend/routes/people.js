const express = require('express');
const router = express.Router();
const db = require('../db');

function generateId() {
  const row = db.prepare('SELECT MAX(CAST(id AS INTEGER)) as max_id FROM people').get();
  return String((row.max_id || 0) + 1).padStart(4, '0');
}

function parsePerson(row) {
  if (!row) return null;
  return {
    ...row,
    devices: JSON.parse(row.devices),
    location: JSON.parse(row.location),
  };
}

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM people ORDER BY id ASC').all();
  res.json(rows.map(parsePerson));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM people WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Person not found' });
  res.json(parsePerson(row));
});

router.post('/', (req, res) => {
  const { first_name, last_name, telephone, email, devices, location, dob } = req.body;
  if (!first_name || !last_name || !email) {
    return res.status(400).json({ error: 'first_name, last_name, and email are required' });
  }

  const id = generateId();
  const devicesJson = JSON.stringify(Array.isArray(devices) ? devices : []);
  const locationJson = JSON.stringify(location && typeof location === 'object' ? location : {});

  try {
    db.prepare(
      'INSERT INTO people (id, first_name, last_name, telephone, email, devices, location, dob) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, first_name, last_name, telephone || '', email, devicesJson, locationJson, dob || '');
    const person = db.prepare('SELECT * FROM people WHERE id = ?').get(id);
    res.status(201).json(parsePerson(person));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', (req, res) => {
  const { first_name, last_name, telephone, email, devices, location, dob } = req.body;
  if (!first_name || !last_name || !email) {
    return res.status(400).json({ error: 'first_name, last_name, and email are required' });
  }

  const exists = db.prepare('SELECT id FROM people WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Person not found' });

  const devicesJson = JSON.stringify(Array.isArray(devices) ? devices : []);
  const locationJson = JSON.stringify(location && typeof location === 'object' ? location : {});

  try {
    db.prepare(
      'UPDATE people SET first_name=?, last_name=?, telephone=?, email=?, devices=?, location=?, dob=? WHERE id=?'
    ).run(first_name, last_name, telephone || '', email, devicesJson, locationJson, dob || '', req.params.id);
    const person = db.prepare('SELECT * FROM people WHERE id = ?').get(req.params.id);
    res.json(parsePerson(person));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', (req, res) => {
  const exists = db.prepare('SELECT id FROM people WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Person not found' });

  db.prepare('DELETE FROM people WHERE id = ?').run(req.params.id);
  res.status(204).send();
});

module.exports = router;
