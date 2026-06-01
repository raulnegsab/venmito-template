const express = require('express');
const router = express.Router();
const db = require('../db');

const TABLES = ['people', 'promotions', 'transactions', 'transfers', 'users', 'consolidated_entities', 'consolidation_log', 'fraud_results', 'fraud_history'];

router.delete('/clear-all', (req, res) => {
  const counts = {};
  const clear = db.transaction(() => {
    for (const table of TABLES) {
      const { changes } = db.prepare(`DELETE FROM ${table}`).run();
      counts[table] = changes;
    }
  });
  try {
    clear();
    res.json({ cleared: counts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
