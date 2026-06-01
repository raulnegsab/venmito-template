const express = require('express');
const router  = express.Router();
const db      = require('../db');

function safeParseItems(raw) { try { return JSON.parse(raw) || []; } catch { return []; } }

function toTimestamp(str) {
  if (!str && str !== 0) return null;
  const s = String(str).trim();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) {
    const ms = Math.round((parseFloat(s) - 25569) * 86400000);
    return isNaN(ms) ? null : ms;
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.getTime();
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const d2 = new Date(`${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`);
    if (!isNaN(d2.getTime())) return d2.getTime();
  }
  return null;
}

const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

router.get('/', (req, res) => {
  const people       = db.prepare('SELECT COUNT(*) as n FROM people').get().n;
  const transactions = db.prepare('SELECT COUNT(*) as n FROM transactions').get().n;
  const transfers    = db.prepare('SELECT COUNT(*) as n FROM transfers').get().n;
  const promotions   = db.prepare('SELECT COUNT(*) as n FROM promotions').get().n;
  const users        = db.prepare('SELECT COUNT(*) as n FROM users').get().n;

  const allItems = db.prepare('SELECT items FROM transactions').all()
    .flatMap(t => safeParseItems(t.items));
  const total_revenue = +allItems.reduce((s, i) => s + (i.price || 0), 0).toFixed(2);

  const monthMap = new Map(); // "2024-03" → { revenue, promotions, year, month_num }

  for (const tx of db.prepare('SELECT date, items FROM transactions').all()) {
    const ms = toTimestamp(tx.date);
    if (!ms) continue;
    const d     = new Date(ms);
    const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}`;
    if (!monthMap.has(key)) monthMap.set(key, { key, year: d.getFullYear(), month_num: d.getMonth() + 1, revenue: 0, promotions: 0 });
    const items = safeParseItems(tx.items);
    monthMap.get(key).revenue += items.reduce((s, i) => s + (i.price || 0), 0);
  }

  for (const p of db.prepare('SELECT promotion_date FROM promotions').all()) {
    const ms = toTimestamp(p.promotion_date);
    if (!ms) continue;
    const d   = new Date(ms);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}`;
    if (!monthMap.has(key)) monthMap.set(key, { key, year: d.getFullYear(), month_num: d.getMonth() + 1, revenue: 0, promotions: 0 });
    monthMap.get(key).promotions++;
  }

  const chart = Array.from(monthMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(m => ({
      label:      `${MONTH_SHORT[m.month_num - 1]} ${m.year}`,
      year:       m.year,
      month_num:  m.month_num,
      revenue:    +m.revenue.toFixed(2),
      promotions: m.promotions,
    }));

  res.json({ counts: { people, transactions, transfers, promotions, users, total_revenue }, chart });
});

module.exports = router;
