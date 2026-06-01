#!/usr/bin/env node
'use strict';

const db   = require('./db');
const fs   = require('fs');
const path = require('path');

// ANSI color helpers — disabled when output is piped
const tty   = process.stdout.isTTY;
const bold  = s => tty ? `\x1b[1m${s}\x1b[0m`  : s;
const dim   = s => tty ? `\x1b[2m${s}\x1b[0m`  : s;
const cyan  = s => tty ? `\x1b[36m${s}\x1b[0m` : s;
const green = s => tty ? `\x1b[32m${s}\x1b[0m` : s;
const red   = s => tty ? `\x1b[31m${s}\x1b[0m` : s;
const yellow = s => tty ? `\x1b[33m${s}\x1b[0m` : s;

// arg parsing
const rawArgs  = process.argv.slice(2);
const cmd      = rawArgs.find(a => !a.startsWith('-')) ?? 'help';
const flags    = {};
const positional = [];

for (let i = 0; i < rawArgs.length; i++) {
  const a = rawArgs[i];
  if (a === cmd) continue;
  if (a.startsWith('--')) {
    const key = a.slice(2);
    const next = rawArgs[i + 1];
    flags[key] = next && !next.startsWith('--') ? rawArgs[++i] : true;
  } else if (!a.startsWith('-')) {
    positional.push(a);
  }
}

function safeItems(raw) {
  try { return JSON.parse(raw) || []; } catch { return []; }
}

function money(n) {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function printTable(cols, rows) {
  if (!rows.length) { console.log(dim('  (no records)\n')); return; }
  const widths = cols.map((c, i) =>
    Math.max(c.length, ...rows.map(r => String(r[i] ?? '').length))
  );
  const hr  = widths.map(w => '─'.repeat(w + 2)).join('┼');
  const fmt = r => widths.map((w, i) => ` ${String(r[i] ?? '').padEnd(w)} `).join('│');
  console.log('\n' + bold(fmt(cols.map(c => c.toUpperCase()))));
  console.log(dim(hr));
  rows.forEach(r => console.log(fmt(r)));
  console.log(dim(`\n  ${rows.length} row${rows.length !== 1 ? 's' : ''}\n`));
}

// ─── commands ───────────────────────────────────────────────────────────────

function cmdStats() {
  const count = t => db.prepare(`SELECT COUNT(*) as n FROM ${t}`).get().n;

  const revenue = db.prepare('SELECT items FROM transactions').all()
    .flatMap(t => safeItems(t.items))
    .reduce((s, i) => s + (i.price || 0), 0);

  const pending = count('fraud_results');

  console.log('\n' + bold(cyan('  Venmito — Database Overview')));
  console.log(dim('  ──────────────────────────────────────'));
  console.log(`  People            ${bold(String(count('people')))}`);
  console.log(`  Transactions      ${bold(String(count('transactions')))}`);
  console.log(`  Transfers         ${bold(String(count('transfers')))}`);
  console.log(`  Promotions        ${bold(String(count('promotions')))}`);
  console.log(`  Users             ${bold(String(count('users')))}`);
  console.log(`  Total Revenue     ${bold(green(money(revenue)))}`);
  console.log(`  Fraud (pending)   ${bold(pending > 0 ? red(String(pending)) : String(pending))}`);
  console.log();
}

function cmdPeople() {
  const q     = flags.search ?? '';
  const limit = parseInt(flags.limit ?? '50', 10);

  let rows = db.prepare('SELECT * FROM people ORDER BY last_name, first_name').all();
  if (q) {
    const lq = q.toLowerCase();
    rows = rows.filter(p =>
      [p.first_name, p.last_name, p.email, p.telephone].some(v => v?.toLowerCase().includes(lq))
    );
  }
  rows = rows.slice(0, limit);

  if (flags.json) { console.log(JSON.stringify(rows, null, 2)); return; }

  printTable(
    ['ID', 'Name', 'Email', 'Phone', 'DOB'],
    rows.map(p => [p.id, `${p.first_name} ${p.last_name}`, p.email, p.telephone || '—', p.dob || '—'])
  );
}

function cmdTransactions() {
  const limit = parseInt(flags.limit ?? '50', 10);
  const store = flags.store ?? '';

  let rows = db.prepare('SELECT * FROM transactions ORDER BY date DESC').all();
  if (store) rows = rows.filter(t => t.store?.toLowerCase().includes(store.toLowerCase()));
  rows = rows.slice(0, limit);

  if (flags.json) {
    console.log(JSON.stringify(rows.map(t => ({ ...t, items: safeItems(t.items) })), null, 2));
    return;
  }

  printTable(
    ['ID', 'Date', 'Store', 'Items', 'Total'],
    rows.map(t => {
      const items = safeItems(t.items);
      const total = items.reduce((s, i) => s + (i.price || 0), 0);
      return [t.id, t.date || '—', t.store || '—', items.length, money(total)];
    })
  );
}

function cmdTransfers() {
  const limit = parseInt(flags.limit ?? '50', 10);
  const rows  = db.prepare('SELECT * FROM transfers ORDER BY date DESC').all().slice(0, limit);

  if (flags.json) { console.log(JSON.stringify(rows, null, 2)); return; }

  const people = new Map(
    db.prepare('SELECT id, first_name, last_name FROM people').all()
      .map(p => [p.id, `${p.first_name} ${p.last_name}`])
  );

  printTable(
    ['ID', 'Date', 'Sender', 'Recipient', 'Amount'],
    rows.map(t => [
      t.id, t.date || '—',
      people.get(t.sender_id)    || t.sender_id,
      people.get(t.recipient_id) || t.recipient_id,
      money(t.amount),
    ])
  );
}

function cmdPromotions() {
  const limit = parseInt(flags.limit ?? '50', 10);
  const rows  = db.prepare('SELECT * FROM promotions ORDER BY promotion_date DESC').all().slice(0, limit);

  if (flags.json) { console.log(JSON.stringify(rows, null, 2)); return; }

  printTable(
    ['ID', 'Email', 'Promotion', 'Responded', 'Date'],
    rows.map(p => [p.id, p.client_email, p.promotion || '—', p.responded, p.promotion_date || '—'])
  );
}

function cmdFraud() {
  const rows = db.prepare('SELECT * FROM fraud_results ORDER BY detected_at DESC').all();

  if (flags.json) { console.log(JSON.stringify(rows, null, 2)); return; }
  if (!rows.length) { console.log('\n' + green('  No pending fraud results.\n')); return; }

  printTable(
    ['ID', 'Target', 'Record ID', 'Rule', 'Action', 'Risk', 'Detected'],
    rows.map(r => [
      r.id, r.target, r.record_id, r.rule_name,
      r.action, r.risk_level || '—',
      (r.detected_at || '').slice(0, 16),
    ])
  );
}

function cmdReport() {
  const name = positional[0];

  if (name === 'top-items') {
    const txs = db.prepare('SELECT items FROM transactions').all();
    const itemMap = new Map();
    for (const tx of txs) {
      for (const item of safeItems(tx.items)) {
        const key = (item.item || '').trim() || '(unknown)';
        if (!itemMap.has(key)) itemMap.set(key, { item: key, quantity: 0, revenue: 0, orders: 0 });
        const row = itemMap.get(key);
        row.quantity += item.quantity || 1;
        row.revenue  += item.price    || 0;
        row.orders++;
      }
    }
    const rows = Array.from(itemMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, parseInt(flags.limit ?? '20', 10));

    if (flags.json) { console.log(JSON.stringify(rows, null, 2)); return; }

    printTable(
      ['Item', 'Orders', 'Qty Sold', 'Revenue'],
      rows.map(r => [r.item, r.orders, r.quantity, money(r.revenue)])
    );

  } else if (name === 'top-senders') {
    const people = new Map(
      db.prepare('SELECT id, first_name, last_name, email FROM people').all()
        .map(p => [p.id, { name: `${p.first_name} ${p.last_name}`, email: p.email }])
    );
    const senderMap = new Map();
    for (const t of db.prepare('SELECT sender_id, amount FROM transfers').all()) {
      if (!senderMap.has(t.sender_id)) senderMap.set(t.sender_id, { id: t.sender_id, count: 0, total: 0 });
      const s = senderMap.get(t.sender_id);
      s.count++;
      s.total += t.amount || 0;
    }
    const rows = Array.from(senderMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, parseInt(flags.limit ?? '20', 10));

    if (flags.json) { console.log(JSON.stringify(rows, null, 2)); return; }

    printTable(
      ['Person', 'Email', 'Transfers', 'Total Sent'],
      rows.map(r => {
        const p = people.get(r.id);
        return [p?.name || r.id, p?.email || '—', r.count, money(r.total)];
      })
    );

  } else if (name === 'promo-conversion') {
    const promos = db.prepare('SELECT * FROM promotions').all();
    const people = new Map(db.prepare('SELECT telephone, first_name, last_name FROM people').all()
      .map(p => [p.telephone?.trim(), `${p.first_name} ${p.last_name}`]));
    const txByPhone = new Map();
    for (const tx of db.prepare('SELECT phone FROM transactions').all()) {
      if (!tx.phone) continue;
      txByPhone.set(tx.phone, (txByPhone.get(tx.phone) || 0) + 1);
    }

    const responded  = promos.filter(p => p.responded === 'Yes').length;
    const converted  = promos.filter(p => txByPhone.has(p.telephone)).length;
    const rate       = promos.length ? ((converted / promos.length) * 100).toFixed(1) : '0.0';

    if (flags.json) {
      console.log(JSON.stringify({ total: promos.length, responded, converted, conversion_rate: rate + '%' }, null, 2));
      return;
    }

    console.log('\n' + bold(cyan('  Promotion Conversion Summary')));
    console.log(dim('  ──────────────────────────────────────'));
    console.log(`  Total promotions  ${bold(String(promos.length))}`);
    console.log(`  Responded (Yes)   ${bold(String(responded))}`);
    console.log(`  Converted (txn)   ${bold(green(String(converted)))}`);
    console.log(`  Conversion rate   ${bold(yellow(rate + '%'))}`);
    console.log();

  } else {
    console.error(red('\n  Unknown report. Available: top-items, top-senders, promo-conversion\n'));
    process.exit(1);
  }
}

function csvRow(vals) {
  return vals.map(v => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',');
}

function cmdExport() {
  const TABLES = ['people', 'transactions', 'transfers', 'promotions', 'users', 'fraud_results', 'fraud_history'];
  const target = positional[0];

  if (!target || !TABLES.includes(target)) {
    console.error(red(`\n  Specify a table: ${TABLES.join(', ')}\n`));
    process.exit(1);
  }

  let rows = db.prepare(`SELECT * FROM ${target}`).all();
  if (target === 'transactions') rows = rows.map(r => ({ ...r, items: safeItems(r.items) }));

  const format  = (flags.format || 'json').toLowerCase();
  const outFile = flags.out;

  let output;
  if (format === 'csv') {
    if (!rows.length) { output = ''; }
    else {
      const headers = Object.keys(rows[0]);
      output = [
        csvRow(headers),
        ...rows.map(r => csvRow(headers.map(h => {
          const v = r[h];
          return typeof v === 'object' ? JSON.stringify(v) : v;
        }))),
      ].join('\n');
    }
  } else {
    output = JSON.stringify(rows, null, 2);
  }

  if (outFile) {
    fs.writeFileSync(path.resolve(outFile), output, 'utf8');
    console.log(green(`\n  Exported ${rows.length} rows to ${outFile}\n`));
  } else {
    console.log(output);
  }
}

function cmdHelp() {
  console.log(`
${bold(cyan('Venmito CLI'))} — query and export your data from the terminal

${bold('USAGE')}
  node cli.js <command> [options]

${bold('COMMANDS')}
  ${bold('stats')}                        Overview: record counts and total revenue
  ${bold('people')}                       List people
  ${bold('transactions')}                 List transactions
  ${bold('transfers')}                    List transfers (enriched with names)
  ${bold('promotions')}                   List promotions
  ${bold('fraud')}                        Show pending fraud review queue
  ${bold('report')} <name>               Run a named report
  ${bold('export')} <table>              Export a table to JSON or CSV

${bold('REPORT NAMES')}
  top-items          Best-selling items by revenue
  top-senders        Top transfer senders by volume
  promo-conversion   Promotion response and conversion summary

${bold('OPTIONS')}
  --limit <n>         Max rows to return (default: 50)
  --search <text>     Filter people by name / email / phone
  --store <name>      Filter transactions by store name
  --format csv|json   Export format (default: json)
  --out <file>        Write export to file instead of stdout
  --json              Output raw JSON for any listing command

${bold('EXAMPLES')}
  node cli.js stats
  node cli.js people --search alice --limit 10
  node cli.js transactions --store "Downtown" --limit 20
  node cli.js transfers --json | jq '.[0]'
  node cli.js report top-items --limit 5
  node cli.js report promo-conversion
  node cli.js export transactions --format csv --out transactions.csv
  node cli.js export people --format json --out people.json
  node cli.js fraud --json
`);
}

// dispatch

switch (cmd) {
  case 'stats':        cmdStats();        break;
  case 'people':       cmdPeople();       break;
  case 'transactions': cmdTransactions(); break;
  case 'transfers':    cmdTransfers();    break;
  case 'promotions':   cmdPromotions();   break;
  case 'fraud':        cmdFraud();        break;
  case 'report':       cmdReport();       break;
  case 'export':       cmdExport();       break;
  case 'help':
  default:             cmdHelp();
}
