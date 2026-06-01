const express = require('express');
const router  = express.Router();
const db      = require('../db');

function safeParse(raw)  { try { return JSON.parse(raw) || []; } catch { return []; } }
function parseItems(raw) { try { return JSON.parse(raw) || []; } catch { return []; } }

function parseRule(r) {
  return { ...r, enabled: Boolean(r.enabled), conditions: safeParse(r.conditions) };
}

// rules

router.get('/rules', (req, res) => {
  res.json(db.prepare('SELECT * FROM fraud_rules ORDER BY created_at DESC').all().map(parseRule));
});

router.post('/rules', (req, res) => {
  const { name, description = '', enabled = true, target = 'transaction',
          conditions = [], logic = 'AND', action = 'flag',
          risk_level = null, reason = '' } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });

  const { lastInsertRowid } = db.prepare(`
    INSERT INTO fraud_rules (name,description,enabled,target,conditions,logic,action,risk_level,reason)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(name.trim(), description, enabled ? 1 : 0, target,
         JSON.stringify(conditions), logic, action, risk_level || null, reason);

  res.status(201).json(parseRule(db.prepare('SELECT * FROM fraud_rules WHERE id=?').get(lastInsertRowid)));
});

router.put('/rules/:id', (req, res) => {
  const { name, description = '', enabled, target = 'transaction',
          conditions = [], logic = 'AND', action = 'flag',
          risk_level = null, reason = '' } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });
  if (!db.prepare('SELECT id FROM fraud_rules WHERE id=?').get(req.params.id))
    return res.status(404).json({ error: 'Rule not found.' });

  db.prepare(`
    UPDATE fraud_rules
    SET name=?,description=?,enabled=?,target=?,conditions=?,logic=?,action=?,risk_level=?,reason=?
    WHERE id=?
  `).run(name.trim(), description, enabled ? 1 : 0, target,
         JSON.stringify(conditions), logic, action, risk_level || null, reason, req.params.id);

  res.json(parseRule(db.prepare('SELECT * FROM fraud_rules WHERE id=?').get(req.params.id)));
});

router.patch('/rules/:id/toggle', (req, res) => {
  const rule = db.prepare('SELECT * FROM fraud_rules WHERE id=?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule not found.' });
  db.prepare('UPDATE fraud_rules SET enabled=? WHERE id=?').run(rule.enabled ? 0 : 1, req.params.id);
  res.json(parseRule(db.prepare('SELECT * FROM fraud_rules WHERE id=?').get(req.params.id)));
});

router.delete('/rules/:id', (req, res) => {
  db.prepare('DELETE FROM fraud_rules WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// rule engine

function fieldValue(record, field, target) {
  if (target === 'transaction') {
    const items = Array.isArray(record.items) ? record.items : [];
    switch (field) {
      case 'total_amount':   return items.reduce((s, i) => s + (i.price    || 0), 0);
      case 'item_count':     return items.length;
      case 'total_quantity': return items.reduce((s, i) => s + (i.quantity || 1), 0);
      case 'store':          return record.store || '';
      case 'phone':          return record.phone || '';
      case 'item_names':     return items.map(i => i.item || '').join(', ');
      default: return '';
    }
  } else {
    switch (field) {
      case 'amount':       return record.amount       || 0;
      case 'sender_id':    return record.sender_id    || '';
      case 'recipient_id': return record.recipient_id || '';
      default: return '';
    }
  }
}

function evalCond(cond, record, target) {
  const raw    = fieldValue(record, cond.field, target);
  const recNum = parseFloat(raw);
  const num    = parseFloat(cond.value);
  const recStr = String(raw).toLowerCase();
  const valStr = String(cond.value).toLowerCase();

  switch (cond.operator) {
    case 'gt':          return !isNaN(recNum) && !isNaN(num) && recNum >  num;
    case 'lt':          return !isNaN(recNum) && !isNaN(num) && recNum <  num;
    case 'gte':         return !isNaN(recNum) && !isNaN(num) && recNum >= num;
    case 'lte':         return !isNaN(recNum) && !isNaN(num) && recNum <= num;
    case 'eq':          return recStr === valStr;
    case 'neq':         return recStr !== valStr;
    case 'contains':    return recStr.includes(valStr);
    case 'not_contains':return !recStr.includes(valStr);
    default: return false;
  }
}

function ruleMatches(rule, record) {
  if (!rule.conditions.length) return false;
  return rule.logic === 'OR'
    ? rule.conditions.some(c  => evalCond(c, record, rule.target))
    : rule.conditions.every(c => evalCond(c, record, rule.target));
}

// analyze

router.post('/analyze', (req, res) => {
  const rules = db.prepare('SELECT * FROM fraud_rules WHERE enabled=1').all().map(parseRule);
  if (!rules.length) return res.json({ analyzed: 0, flagged: 0, blocked: 0, risked: 0, total: 0, results: [] });

  const transactions = db.prepare('SELECT * FROM transactions').all()
    .map(tx => ({ ...tx, items: parseItems(tx.items) }));
  const transfers = db.prepare('SELECT * FROM transfers').all();

  const historicTx = new Set(
    db.prepare("SELECT record_id FROM fraud_history WHERE target='transaction'").all().map(r => r.record_id)
  );
  const historicTf = new Set(
    db.prepare("SELECT record_id FROM fraud_history WHERE target='transfer'").all().map(r => r.record_id)
  );

  db.prepare('DELETE FROM fraud_results').run();

  const insert = db.prepare(`
    INSERT INTO fraud_results (rule_id,rule_name,target,record_id,action,risk_level,reason)
    VALUES (?,?,?,?,?,?,?)
  `);

  let flagged = 0, blocked = 0, risked = 0;

  db.transaction(() => {
    for (const rule of rules) {
      const records    = rule.target === 'transaction' ? transactions : transfers;
      const historicSet = rule.target === 'transaction' ? historicTx : historicTf;
      for (const record of records) {
        if (historicSet.has(record.id)) continue;
        if (!ruleMatches(rule, record)) continue;
        insert.run(rule.id, rule.name, rule.target, record.id,
                   rule.action, rule.risk_level || null, rule.reason);
        if (rule.action === 'flag')  flagged++;
        if (rule.action === 'block') blocked++;
        if (rule.action === 'risk')  risked++;
      }
    }
  })();

  const results = db.prepare('SELECT * FROM fraud_results ORDER BY detected_at DESC').all();
  res.json({ analyzed: transactions.length + transfers.length, flagged, blocked, risked, total: flagged + blocked + risked, results });
});

router.get('/results', (req, res) => {
  res.json(db.prepare('SELECT * FROM fraud_results ORDER BY detected_at DESC').all());
});

router.post('/results/:id/allow', (req, res) => {
  const row = db.prepare('SELECT * FROM fraud_results WHERE id=?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Result not found.' });

  let entry;
  db.transaction(() => {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO fraud_history (original_result_id,rule_id,rule_name,target,record_id,action,risk_level,reason,decision,detected_at)
      VALUES (?,?,?,?,?,?,?,?,'allowed',?)
    `).run(row.id, row.rule_id, row.rule_name, row.target, row.record_id,
           row.action, row.risk_level, row.reason, row.detected_at);
    db.prepare('DELETE FROM fraud_results WHERE id=?').run(row.id);
    entry = db.prepare('SELECT * FROM fraud_history WHERE id=?').get(lastInsertRowid);
  })();
  res.json(entry);
});

router.post('/results/:id/reject', (req, res) => {
  const row = db.prepare('SELECT * FROM fraud_results WHERE id=?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Result not found.' });

  let entry;
  db.transaction(() => {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO fraud_history (original_result_id,rule_id,rule_name,target,record_id,action,risk_level,reason,decision,detected_at)
      VALUES (?,?,?,?,?,?,?,?,'rejected',?)
    `).run(row.id, row.rule_id, row.rule_name, row.target, row.record_id,
           row.action, row.risk_level, row.reason, row.detected_at);
    db.prepare('DELETE FROM fraud_results WHERE id=?').run(row.id);
    entry = db.prepare('SELECT * FROM fraud_history WHERE id=?').get(lastInsertRowid);
  })();
  res.json(entry);
});

router.get('/history', (req, res) => {
  res.json(db.prepare('SELECT * FROM fraud_history ORDER BY decided_at DESC').all());
});

router.post('/history/:id/reopen', (req, res) => {
  const row = db.prepare('SELECT * FROM fraud_history WHERE id=?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'History entry not found.' });

  let result;
  db.transaction(() => {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO fraud_results (rule_id,rule_name,target,record_id,action,risk_level,reason)
      VALUES (?,?,?,?,?,?,?)
    `).run(row.rule_id, row.rule_name, row.target, row.record_id,
           row.action, row.risk_level, row.reason);
    db.prepare('DELETE FROM fraud_history WHERE id=?').run(row.id);
    result = db.prepare('SELECT * FROM fraud_results WHERE id=?').get(lastInsertRowid);
  })();
  res.json(result);
});

router.delete('/results', (req, res) => {
  db.prepare('DELETE FROM fraud_results').run();
  res.json({ ok: true });
});

// flag person

router.post('/flag-person', (req, res) => {
  const { email, action = 'flag', risk_level = null, reason = '' } = req.body;
  if (!email?.trim()) return res.status(400).json({ error: 'Email is required.' });

  const person = db.prepare('SELECT * FROM people WHERE LOWER(email) = LOWER(?)').get(email.trim());
  if (!person) return res.status(404).json({ error: `No person found with email "${email.trim()}".` });

  const transactions = person.telephone
    ? db.prepare('SELECT id FROM transactions WHERE phone = ?').all(person.telephone)
    : [];

  const transfers = db.prepare(
    'SELECT id FROM transfers WHERE sender_id = ? OR recipient_id = ?'
  ).all(person.id, person.id);

  const existingIds = new Set([
    ...db.prepare('SELECT record_id FROM fraud_results').all().map(r => r.record_id),
    ...db.prepare('SELECT record_id FROM fraud_history').all().map(r => r.record_id),
  ]);

  const insert = db.prepare(`
    INSERT INTO fraud_results (rule_id, rule_name, target, record_id, action, risk_level, reason)
    VALUES (0, 'Manual: Flag Person', ?, ?, ?, ?, ?)
  `);

  const fullName   = `${person.first_name} ${person.last_name}`;
  const flagReason = reason.trim() || `Manually flagged — ${email.trim()}`;
  const riskVal    = action !== 'block' ? (risk_level || null) : null;

  let txFlagged = 0, tfFlagged = 0;

  db.transaction(() => {
    for (const tx of transactions) {
      if (existingIds.has(tx.id)) continue;
      insert.run('transaction', tx.id, action, riskVal, flagReason);
      txFlagged++;
    }
    for (const tf of transfers) {
      if (existingIds.has(tf.id)) continue;
      insert.run('transfer', tf.id, action, riskVal, flagReason);
      tfFlagged++;
    }
  })();

  const results = db.prepare('SELECT * FROM fraud_results ORDER BY detected_at DESC').all();

  res.json({
    person_name: fullName,
    email: person.email,
    transactions_flagged: txFlagged,
    transfers_flagged: tfFlagged,
    already_pending: transactions.length + transfers.length - txFlagged - tfFlagged,
    total: txFlagged + tfFlagged,
    results,
  });
});

module.exports = router;
