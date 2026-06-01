const express = require('express');
const bcrypt  = require('bcryptjs');
const router  = express.Router();
const db      = require('../db');

function strip(user) {
  if (!user) return user;
  const { password, ...safe } = user;
  return safe;
}

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM users ORDER BY created_at DESC').all().map(strip));
});

router.get('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(strip(user));
});

router.post('/', (req, res) => {
  const { name, email, password, role = 'user' } = req.body;
  if (!name?.trim() || !email?.trim()) return res.status(400).json({ error: 'name and email are required' });
  if (!password?.trim())               return res.status(400).json({ error: 'password is required' });

  const validRole = role === 'admin' ? 'admin' : 'user';

  try {
    const hash = bcrypt.hashSync(password, 10);
    const { lastInsertRowid } = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)')
      .run(name.trim(), email.trim().toLowerCase(), hash, validRole);
    res.status(201).json(strip(db.prepare('SELECT * FROM users WHERE id=?').get(lastInsertRowid)));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name?.trim() || !email?.trim()) return res.status(400).json({ error: 'name and email are required' });

  const existing = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  const validRole = role === 'admin' ? 'admin' : role === 'user' ? 'user' : existing.role;

  try {
    const newHash = password?.trim() ? bcrypt.hashSync(password, 10) : existing.password;
    db.prepare('UPDATE users SET name=?, email=?, password=?, role=? WHERE id=?')
      .run(name.trim(), email.trim().toLowerCase(), newHash, validRole, req.params.id);
    res.json(strip(db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id)));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM users WHERE id=?').get(req.params.id))
    return res.status(404).json({ error: 'User not found' });
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.status(204).send();
});

module.exports = router;
