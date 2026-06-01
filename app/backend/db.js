const Database = require('better-sqlite3');
const bcrypt    = require('bcryptjs');
const path      = require('path');

const db = new Database(path.join(__dirname, 'xtillion.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// migrations
try { db.exec(`ALTER TABLE users ADD COLUMN password TEXT`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'admin'`); } catch {}

// seed default accounts when the table is empty
if (db.prepare('SELECT COUNT(*) as n FROM users').get().n === 0) {
  const insert = db.prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)');
  insert.run('Admin', 'admin@venmito.com', bcrypt.hashSync('admin123', 10), 'admin');
  insert.run('User',  'user@venmito.com',  bcrypt.hashSync('user123',  10), 'user');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    telephone TEXT,
    email TEXT NOT NULL UNIQUE,
    devices TEXT NOT NULL DEFAULT '[]',
    location TEXT NOT NULL DEFAULT '{}',
    dob TEXT
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS promotions (
    id TEXT PRIMARY KEY,
    client_email TEXT NOT NULL,
    telephone TEXT,
    promotion TEXT,
    responded TEXT NOT NULL DEFAULT 'Pending',
    promotion_date TEXT
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    items TEXT NOT NULL DEFAULT '[]',
    phone TEXT,
    store TEXT,
    date TEXT
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS transfers (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL,
    recipient_id TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    date TEXT
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS fraud_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1,
    target TEXT NOT NULL DEFAULT 'transaction',
    conditions TEXT NOT NULL DEFAULT '[]',
    logic TEXT NOT NULL DEFAULT 'AND',
    action TEXT NOT NULL DEFAULT 'flag',
    risk_level TEXT DEFAULT NULL,
    reason TEXT NOT NULL DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS fraud_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rule_id INTEGER NOT NULL,
    rule_name TEXT NOT NULL,
    target TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL,
    risk_level TEXT DEFAULT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    reviewed_at DATETIME DEFAULT NULL,
    detected_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Migration: add columns for DBs created before review support was added
try { db.exec(`ALTER TABLE fraud_results ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'`); } catch {}
try { db.exec(`ALTER TABLE fraud_results ADD COLUMN reviewed_at DATETIME DEFAULT NULL`); } catch {}

db.exec(`
  CREATE TABLE IF NOT EXISTS fraud_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    original_result_id INTEGER,
    rule_id INTEGER NOT NULL,
    rule_name TEXT NOT NULL,
    target TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL,
    risk_level TEXT DEFAULT NULL,
    reason TEXT NOT NULL,
    decision TEXT NOT NULL,
    decided_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    detected_at TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS consolidated_entities (
    id TEXT PRIMARY KEY,
    person_id TEXT,
    first_name TEXT NOT NULL DEFAULT '',
    last_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    telephone TEXT NOT NULL DEFAULT '',
    dob TEXT NOT NULL DEFAULT '',
    devices TEXT NOT NULL DEFAULT '[]',
    location TEXT NOT NULL DEFAULT '{}',
    promotion_ids TEXT NOT NULL DEFAULT '[]',
    transaction_ids TEXT NOT NULL DEFAULT '[]',
    sent_transfer_ids TEXT NOT NULL DEFAULT '[]',
    received_transfer_ids TEXT NOT NULL DEFAULT '[]',
    has_inconsistencies INTEGER NOT NULL DEFAULT 0,
    inconsistency_notes TEXT NOT NULL DEFAULT '[]',
    last_consolidated DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS consolidation_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    entities_total INTEGER NOT NULL DEFAULT 0,
    people_matched INTEGER NOT NULL DEFAULT 0,
    promotions_linked INTEGER NOT NULL DEFAULT 0,
    transactions_linked INTEGER NOT NULL DEFAULT 0,
    sent_transfers_linked INTEGER NOT NULL DEFAULT 0,
    received_transfers_linked INTEGER NOT NULL DEFAULT 0,
    orphaned_promotions INTEGER NOT NULL DEFAULT 0,
    orphaned_transactions INTEGER NOT NULL DEFAULT 0,
    trigger_source TEXT NOT NULL DEFAULT 'manual'
  )
`);

module.exports = db;
