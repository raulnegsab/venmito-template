const express = require('express');
const router  = express.Router();

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Venmito API Docs</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f7f8fc;color:#1e293b;line-height:1.6}
  a{color:#667eea;text-decoration:none}&:hover{text-decoration:underline}

  .layout{display:flex;min-height:100vh}

  /* sidebar */
  .sidebar{width:240px;min-width:240px;background:#1a1a2e;padding:2rem 0;position:sticky;top:0;height:100vh;overflow-y:auto;flex-shrink:0}
  .sidebar-brand{padding:0 1.5rem 1.5rem;border-bottom:1px solid rgba(255,255,255,.08);margin-bottom:1.25rem}
  .sidebar-brand h1{font-size:1.15rem;font-weight:700;color:#fff;letter-spacing:.04em}
  .sidebar-brand p{font-size:.72rem;color:rgba(255,255,255,.4);margin-top:.2rem}
  .nav-group{padding:0 1rem .5rem}
  .nav-group-label{font-size:.65rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:rgba(255,255,255,.3);padding:.5rem .5rem .25rem}
  .nav-link{display:block;padding:.35rem .5rem;font-size:.82rem;color:rgba(255,255,255,.6);border-radius:6px;transition:background .12s,color .12s}
  .nav-link:hover{background:rgba(255,255,255,.07);color:#fff;text-decoration:none}

  /* content */
  .content{flex:1;padding:2.5rem 3rem;max-width:900px}
  h1.page-title{font-size:1.75rem;font-weight:700;color:#1a1a2e;margin-bottom:.4rem}
  .page-sub{font-size:.9rem;color:#64748b;margin-bottom:2.5rem}
  .base-url{display:inline-block;background:#1a1a2e;color:#a5b4fc;font-family:monospace;font-size:.85rem;padding:.35rem .85rem;border-radius:6px;margin-bottom:2.5rem}

  /* section */
  .section{margin-bottom:3rem}
  .section-title{font-size:1.1rem;font-weight:700;color:#1a1a2e;padding-bottom:.5rem;border-bottom:2px solid #e2e8f0;margin-bottom:1.25rem}

  /* endpoint card */
  .endpoint{background:#fff;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:1rem;overflow:hidden}
  .ep-header{display:flex;align-items:center;gap:.75rem;padding:.85rem 1.25rem;cursor:pointer}
  .method{font-size:.72rem;font-weight:700;padding:.2rem .55rem;border-radius:4px;letter-spacing:.04em;font-family:monospace;flex-shrink:0}
  .GET   {background:#dcfce7;color:#15803d}
  .POST  {background:#dbeafe;color:#1d4ed8}
  .PUT   {background:#fef9c3;color:#92400e}
  .PATCH {background:#f3e8ff;color:#6d28d9}
  .DELETE{background:#fee2e2;color:#b91c1c}
  .ep-path{font-family:monospace;font-size:.9rem;font-weight:600;color:#1e293b}
  .ep-desc{font-size:.82rem;color:#64748b;margin-left:auto}
  .ep-body{padding:0 1.25rem 1.25rem;border-top:1px solid #f1f5f9}

  /* params / response */
  .param-table{width:100%;border-collapse:collapse;font-size:.82rem;margin-top:.85rem}
  .param-table th{text-align:left;padding:.4rem .75rem;background:#f8fafc;font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748b;border-bottom:1px solid #e2e8f0}
  .param-table td{padding:.45rem .75rem;border-bottom:1px solid #f1f5f9;vertical-align:top}
  .param-table tr:last-child td{border-bottom:none}
  .param-name{font-family:monospace;font-weight:600;color:#4338ca}
  .param-type{font-family:monospace;font-size:.75rem;color:#94a3b8}
  .param-req{color:#dc2626;font-size:.7rem;font-weight:700}

  code{font-family:monospace;font-size:.82rem;background:#f1f5f9;padding:.1rem .35rem;border-radius:3px;color:#334155}
  pre{background:#1a1a2e;color:#e2e8f0;padding:1rem 1.25rem;border-radius:8px;overflow-x:auto;font-size:.8rem;margin-top:.85rem;line-height:1.6}
  pre .key{color:#a5b4fc}
  pre .str{color:#86efac}
  pre .num{color:#fbbf24}
  pre .bool{color:#f87171}

  .label{display:inline-block;font-size:.68rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;padding:.1rem .4rem;border-radius:3px;margin-top:.75rem;margin-bottom:.3rem}
  .label-params{background:#fef3c7;color:#92400e}
  .label-body{background:#dbeafe;color:#1d4ed8}
  .label-response{background:#dcfce7;color:#15803d}

  .note{font-size:.82rem;color:#64748b;margin-top:.75rem;padding:.6rem .9rem;background:#f8fafc;border-radius:6px;border-left:3px solid #c7d2fe}
</style>
</head>
<body>
<div class="layout">

<nav class="sidebar">
  <div class="sidebar-brand">
    <h1>Venmito API</h1>
    <p>REST Reference v1.0</p>
  </div>
  <div class="nav-group">
    <div class="nav-group-label">Auth</div>
    <a class="nav-link" href="#auth">Authentication</a>
  </div>
  <div class="nav-group">
    <div class="nav-group-label">Core Data</div>
    <a class="nav-link" href="#dashboard">Dashboard</a>
    <a class="nav-link" href="#people">People</a>
    <a class="nav-link" href="#transactions">Transactions</a>
    <a class="nav-link" href="#transfers">Transfers</a>
    <a class="nav-link" href="#promotions">Promotions</a>
  </div>
  <div class="nav-group">
    <div class="nav-group-label">Reports</div>
    <a class="nav-link" href="#reports">Promotion Trends</a>
    <a class="nav-link" href="#reports">Quarterly Items</a>
    <a class="nav-link" href="#reports">Item by Age</a>
    <a class="nav-link" href="#reports">Transfer Activity</a>
    <a class="nav-link" href="#reports">Best Seller</a>
  </div>
  <div class="nav-group">
    <div class="nav-group-label">Fraud &amp; Risk</div>
    <a class="nav-link" href="#fraud">Fraud</a>
  </div>
  <div class="nav-group">
    <div class="nav-group-label">Other</div>
    <a class="nav-link" href="#upload">Upload</a>
    <a class="nav-link" href="#consolidate">Consolidate</a>
  </div>
</nav>

<main class="content">
  <h1 class="page-title">Venmito REST API</h1>
  <p class="page-sub">A RESTful API for programmatic access to all Venmito data — people, transactions, transfers, promotions, fraud results, and analytics reports.</p>
  <div class="base-url">Base URL: http://localhost:3000</div>

  <!-- AUTH -->
  <div class="section" id="auth">
    <div class="section-title">Authentication</div>
    <p style="font-size:.85rem;color:#475569;margin-bottom:1rem">
      The API uses a simple credential-based login. POST your email and password to receive a user object including role (<code>admin</code> or <code>user</code>). Store this on the client and include it as needed. All other endpoints are currently open — authentication is enforced at the UI layer.
    </p>

    <div class="endpoint">
      <div class="ep-header">
        <span class="method POST">POST</span>
        <span class="ep-path">/api/auth/login</span>
        <span class="ep-desc">Validate credentials and return user info</span>
      </div>
      <div class="ep-body">
        <div class="label label-body">Request body</div>
        <pre>{ <span class="key">"email"</span>: <span class="str">"admin@venmito.com"</span>, <span class="key">"password"</span>: <span class="str">"admin123"</span> }</pre>
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"id"</span>: <span class="num">1</span>, <span class="key">"name"</span>: <span class="str">"Admin"</span>, <span class="key">"email"</span>: <span class="str">"admin@venmito.com"</span>, <span class="key">"role"</span>: <span class="str">"admin"</span>, <span class="key">"created_at"</span>: <span class="str">"2025-01-01T00:00:00"</span> }</pre>
        <p class="note">Returns <code>401</code> with <code>{ "error": "Invalid email or password." }</code> on failure.</p>
      </div>
    </div>
  </div>

  <!-- DASHBOARD -->
  <div class="section" id="dashboard">
    <div class="section-title">Dashboard</div>
    <div class="endpoint">
      <div class="ep-header">
        <span class="method GET">GET</span>
        <span class="ep-path">/api/dashboard</span>
        <span class="ep-desc">Record counts + monthly chart data</span>
      </div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>{
  <span class="key">"counts"</span>: { <span class="key">"people"</span>: <span class="num">120</span>, <span class="key">"transactions"</span>: <span class="num">450</span>, <span class="key">"transfers"</span>: <span class="num">230</span>, <span class="key">"promotions"</span>: <span class="num">80</span>, <span class="key">"users"</span>: <span class="num">2</span>, <span class="key">"total_revenue"</span>: <span class="num">94820.50</span> },
  <span class="key">"chart"</span>: [{ <span class="key">"label"</span>: <span class="str">"Jan 2024"</span>, <span class="key">"year"</span>: <span class="num">2024</span>, <span class="key">"month_num"</span>: <span class="num">1</span>, <span class="key">"revenue"</span>: <span class="num">12400.00</span>, <span class="key">"promotions"</span>: <span class="num">8</span> }]
}</pre>
      </div>
    </div>
  </div>

  <!-- PEOPLE -->
  <div class="section" id="people">
    <div class="section-title">People</div>
    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/people</span><span class="ep-desc">List all people</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>[{ <span class="key">"id"</span>: <span class="str">"0001"</span>, <span class="key">"first_name"</span>: <span class="str">"Alice"</span>, <span class="key">"last_name"</span>: <span class="str">"Smith"</span>, <span class="key">"email"</span>: <span class="str">"alice@example.com"</span>, <span class="key">"telephone"</span>: <span class="str">"555-1234"</span>, <span class="key">"dob"</span>: <span class="str">"1990-04-12"</span>, <span class="key">"devices"</span>: [<span class="str">"iOS"</span>], <span class="key">"location"</span>: { <span class="key">"City"</span>: <span class="str">"Miami"</span>, <span class="key">"Country"</span>: <span class="str">"US"</span> } }]</pre>
      </div>
    </div>
    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/people/:id</span><span class="ep-desc">Get a single person</span></div>
    </div>
    <div class="endpoint">
      <div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/people</span><span class="ep-desc">Create a person</span></div>
      <div class="ep-body">
        <div class="label label-body">Request body</div>
        <pre>{ <span class="key">"first_name"</span>: <span class="str">"Alice"</span>, <span class="key">"last_name"</span>: <span class="str">"Smith"</span>, <span class="key">"email"</span>: <span class="str">"alice@example.com"</span>, <span class="key">"telephone"</span>: <span class="str">"555-1234"</span>, <span class="key">"dob"</span>: <span class="str">"1990-04-12"</span>, <span class="key">"devices"</span>: [<span class="str">"iOS"</span>], <span class="key">"location"</span>: { <span class="key">"City"</span>: <span class="str">"Miami"</span>, <span class="key">"Country"</span>: <span class="str">"US"</span> } }</pre>
      </div>
    </div>
    <div class="endpoint">
      <div class="ep-header"><span class="method PUT">PUT</span><span class="ep-path">/api/people/:id</span><span class="ep-desc">Update a person</span></div>
    </div>
    <div class="endpoint">
      <div class="ep-header"><span class="method DELETE">DELETE</span><span class="ep-path">/api/people/:id</span><span class="ep-desc">Delete a person</span></div>
    </div>
  </div>

  <!-- TRANSACTIONS -->
  <div class="section" id="transactions">
    <div class="section-title">Transactions</div>
    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/transactions</span><span class="ep-desc">List all transactions</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>[{ <span class="key">"id"</span>: <span class="str">"0001"</span>, <span class="key">"phone"</span>: <span class="str">"555-1234"</span>, <span class="key">"store"</span>: <span class="str">"Main St"</span>, <span class="key">"date"</span>: <span class="str">"2024-03-15"</span>, <span class="key">"items"</span>: [{ <span class="key">"item"</span>: <span class="str">"Widget"</span>, <span class="key">"price"</span>: <span class="num">29.99</span>, <span class="key">"quantity"</span>: <span class="num">2</span> }] }]</pre>
      </div>
    </div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/transactions/:id</span><span class="ep-desc">Get a single transaction</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/transactions</span><span class="ep-desc">Create a transaction</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method PUT">PUT</span><span class="ep-path">/api/transactions/:id</span><span class="ep-desc">Update a transaction</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method DELETE">DELETE</span><span class="ep-path">/api/transactions/:id</span><span class="ep-desc">Delete a transaction</span></div></div>
  </div>

  <!-- TRANSFERS -->
  <div class="section" id="transfers">
    <div class="section-title">Transfers</div>
    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/transfers</span><span class="ep-desc">List all transfers (enriched with sender/recipient names)</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>[{ <span class="key">"id"</span>: <span class="str">"0001"</span>, <span class="key">"sender_id"</span>: <span class="str">"0012"</span>, <span class="key">"recipient_id"</span>: <span class="str">"0047"</span>, <span class="key">"amount"</span>: <span class="num">150.00</span>, <span class="key">"date"</span>: <span class="str">"2024-03-15"</span>, <span class="key">"sender_email"</span>: <span class="str">"alice@example.com"</span>, <span class="key">"recipient_email"</span>: <span class="str">"bob@example.com"</span> }]</pre>
      </div>
    </div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/transfers/:id</span><span class="ep-desc">Get a single transfer</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/transfers</span><span class="ep-desc">Create a transfer</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method PUT">PUT</span><span class="ep-path">/api/transfers/:id</span><span class="ep-desc">Update a transfer</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method DELETE">DELETE</span><span class="ep-path">/api/transfers/:id</span><span class="ep-desc">Delete a transfer</span></div></div>
  </div>

  <!-- PROMOTIONS -->
  <div class="section" id="promotions">
    <div class="section-title">Promotions</div>
    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/promotions</span><span class="ep-desc">List all promotions</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>[{ <span class="key">"id"</span>: <span class="str">"0001"</span>, <span class="key">"client_email"</span>: <span class="str">"alice@example.com"</span>, <span class="key">"telephone"</span>: <span class="str">"555-1234"</span>, <span class="key">"promotion"</span>: <span class="str">"Summer Sale"</span>, <span class="key">"responded"</span>: <span class="str">"Yes"</span>, <span class="key">"promotion_date"</span>: <span class="str">"2024-06-01"</span> }]</pre>
      </div>
    </div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/promotions/:id</span><span class="ep-desc">Get a single promotion</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/promotions</span><span class="ep-desc">Create a promotion</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method PUT">PUT</span><span class="ep-path">/api/promotions/:id</span><span class="ep-desc">Update a promotion</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method DELETE">DELETE</span><span class="ep-path">/api/promotions/:id</span><span class="ep-desc">Delete a promotion</span></div></div>
  </div>

  <!-- REPORTS -->
  <div class="section" id="reports">
    <div class="section-title">Reports</div>
    <p class="note" style="margin-bottom:1rem">All report endpoints are read-only and return pre-aggregated analytics data. Records marked as rejected in the fraud system are excluded from transaction/transfer reports.</p>

    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/reports/promotion-trends</span><span class="ep-desc">Promotion conversion summary + per-campaign breakdown</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"summary"</span>: { <span class="key">"total"</span>: <span class="num">80</span>, <span class="key">"responded"</span>: <span class="num">32</span>, <span class="key">"converted"</span>: <span class="num">18</span>, <span class="key">"linked"</span>: <span class="num">72</span>, <span class="key">"revenue"</span>: <span class="num">9420.00</span> },
  <span class="key">"byPromotion"</span>: [{ <span class="key">"promotion"</span>: <span class="str">"Summer Sale"</span>, <span class="key">"sent"</span>: <span class="num">20</span>, <span class="key">"responded"</span>: <span class="num">8</span>, <span class="key">"converted"</span>: <span class="num">5</span>, <span class="key">"revenue"</span>: <span class="num">2100.00</span> }],
  <span class="key">"topItems"</span>: [{ <span class="key">"item"</span>: <span class="str">"Widget"</span>, <span class="key">"quantity"</span>: <span class="num">42</span>, <span class="key">"revenue"</span>: <span class="num">1260.00</span>, <span class="key">"orders"</span>: <span class="num">20</span> }] }</pre>
      </div>
    </div>

    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/reports/quarterly-items</span><span class="ep-desc">Top items per quarter, ranked by revenue</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"quarters"</span>: [{ <span class="key">"quarter"</span>: <span class="str">"Q1 2024"</span>, <span class="key">"year"</span>: <span class="num">2024</span>, <span class="key">"q"</span>: <span class="num">1</span>, <span class="key">"total_revenue"</span>: <span class="num">28400.00</span>, <span class="key">"total_transactions"</span>: <span class="num">112</span>,
    <span class="key">"items"</span>: [{ <span class="key">"item"</span>: <span class="str">"Widget"</span>, <span class="key">"quantity"</span>: <span class="num">88</span>, <span class="key">"orders"</span>: <span class="num">44</span>, <span class="key">"revenue"</span>: <span class="num">2640.00</span>, <span class="key">"rank"</span>: <span class="num">1</span> }] }] }</pre>
      </div>
    </div>

    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/reports/item-popularity-by-age</span><span class="ep-desc">Top items by age group, per year</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"years"</span>: [{ <span class="key">"year"</span>: <span class="num">2024</span>, <span class="key">"ageGroups"</span>: [{ <span class="key">"group"</span>: <span class="str">"25–34"</span>, <span class="key">"total_revenue"</span>: <span class="num">8200.00</span>, <span class="key">"total_orders"</span>: <span class="num">64</span>, <span class="key">"items"</span>: [...] }] }], <span class="key">"total_linked"</span>: <span class="num">310</span> }</pre>
      </div>
    </div>

    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/reports/transfer-activity</span><span class="ep-desc">Bilateral transfer activity (people who both sent and received)</span></div>
      <div class="ep-body">
        <div class="label label-params">Query params</div>
        <table class="param-table">
          <thead><tr><th>Param</th><th>Type</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td class="param-name">from</td><td class="param-type">date</td><td>Filter transfers on or after this date (ISO or DD/MM/YYYY)</td></tr>
            <tr><td class="param-name">to</td><td class="param-type">date</td><td>Filter transfers on or before this date</td></tr>
          </tbody>
        </table>
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"people"</span>: [{ <span class="key">"person_id"</span>: <span class="str">"0012"</span>, <span class="key">"name"</span>: <span class="str">"Alice Smith"</span>, <span class="key">"email"</span>: <span class="str">"alice@example.com"</span>, <span class="key">"sent_count"</span>: <span class="num">4</span>, <span class="key">"sent_total"</span>: <span class="num">600.00</span>, <span class="key">"received_count"</span>: <span class="num">2</span>, <span class="key">"received_total"</span>: <span class="num">300.00</span>, <span class="key">"net_flow"</span>: <span class="num">300.00</span> }],
  <span class="key">"summary"</span>: { <span class="key">"bilateral_count"</span>: <span class="num">14</span>, <span class="key">"total_participants"</span>: <span class="num">38</span>, <span class="key">"total_transfers"</span>: <span class="num">230</span>, <span class="key">"total_volume"</span>: <span class="num">48200.00</span> } }</pre>
      </div>
    </div>

    <div class="endpoint">
      <div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/reports/best-seller-by-store</span><span class="ep-desc">Top-revenue item per store, by month and year</span></div>
      <div class="ep-body">
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"years"</span>: [{ <span class="key">"year"</span>: <span class="num">2024</span>, <span class="key">"stores"</span>: [<span class="str">"Downtown"</span>, <span class="str">"Mall"</span>],
    <span class="key">"months"</span>: [{ <span class="key">"month"</span>: <span class="num">1</span>, <span class="key">"month_name"</span>: <span class="str">"January"</span>, <span class="key">"by_store"</span>: { <span class="str">"Downtown"</span>: { <span class="key">"best_item"</span>: <span class="str">"Widget"</span>, <span class="key">"revenue"</span>: <span class="num">420.00</span>, <span class="key">"quantity"</span>: <span class="num">14</span>, <span class="key">"orders"</span>: <span class="num">7</span> } } }] }] }</pre>
      </div>
    </div>
  </div>

  <!-- FRAUD -->
  <div class="section" id="fraud">
    <div class="section-title">Fraud &amp; Risk</div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/fraud/rules</span><span class="ep-desc">List all fraud detection rules</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/fraud/rules</span><span class="ep-desc">Create a rule</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method PUT">PUT</span><span class="ep-path">/api/fraud/rules/:id</span><span class="ep-desc">Update a rule</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method PATCH">PATCH</span><span class="ep-path">/api/fraud/rules/:id/toggle</span><span class="ep-desc">Enable / disable a rule</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method DELETE">DELETE</span><span class="ep-path">/api/fraud/rules/:id</span><span class="ep-desc">Delete a rule</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/fraud/analyze</span><span class="ep-desc">Run all enabled rules against unreviewed records</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/fraud/results</span><span class="ep-desc">List pending fraud results awaiting review</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/fraud/results/:id/allow</span><span class="ep-desc">Approve a flagged record (moves to history)</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/fraud/results/:id/reject</span><span class="ep-desc">Reject a flagged record (moves to history)</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/fraud/history</span><span class="ep-desc">List all reviewed fraud decisions</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/fraud/history/:id/reopen</span><span class="ep-desc">Move a history entry back to pending</span></div></div>
    <div class="endpoint">
      <div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/fraud/flag-person</span><span class="ep-desc">Flag all activity for a person by email</span></div>
      <div class="ep-body">
        <div class="label label-body">Request body</div>
        <pre>{ <span class="key">"email"</span>: <span class="str">"alice@example.com"</span>, <span class="key">"action"</span>: <span class="str">"flag"</span>, <span class="key">"risk_level"</span>: <span class="str">"High"</span>, <span class="key">"reason"</span>: <span class="str">"Suspected pattern"</span> }</pre>
        <p class="note"><code>action</code> must be one of <code>flag</code>, <code>block</code>, or <code>risk</code>.</p>
      </div>
    </div>
  </div>

  <!-- UPLOAD -->
  <div class="section" id="upload">
    <div class="section-title">Data Upload</div>
    <div class="endpoint">
      <div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/upload</span><span class="ep-desc">Upload a data file (multipart/form-data)</span></div>
      <div class="ep-body">
        <p style="font-size:.85rem;color:#475569;margin-top:.75rem">Send a <code>multipart/form-data</code> request with a <code>file</code> field. The filename determines the target table — name the file after the table it contains: <code>people.csv</code>, <code>transactions.json</code>, <code>transfers.xlsx</code>, etc.</p>
        <p style="font-size:.85rem;color:#475569;margin-top:.5rem">Supported formats: <code>csv</code>, <code>json</code>, <code>xlsx</code>, <code>xls</code>, <code>xml</code>, <code>yaml</code>, <code>yml</code>. Max file size: 20 MB.</p>
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"table"</span>: <span class="str">"people"</span>, <span class="key">"inserted"</span>: <span class="num">42</span>, <span class="key">"skipped"</span>: <span class="num">3</span>, <span class="key">"errors"</span>: [], <span class="key">"skipReasons"</span>: [<span class="str">"Row 5: email already exists"</span>] }</pre>
        <p class="note">Duplicate detection is applied automatically. Consolidation runs after every successful upload.</p>
      </div>
    </div>
  </div>

  <!-- CONSOLIDATE -->
  <div class="section" id="consolidate">
    <div class="section-title">Consolidation</div>
    <div class="endpoint">
      <div class="ep-header"><span class="method POST">POST</span><span class="ep-path">/api/consolidate</span><span class="ep-desc">Re-run entity consolidation across all tables</span></div>
      <div class="ep-body">
        <p style="font-size:.85rem;color:#475569;margin-top:.75rem">Matches people to their promotions (by email/phone), transactions (by phone), and transfers (by ID). Creates a unified entity view including orphaned records with no matching person.</p>
        <div class="label label-response">Response 200</div>
        <pre>{ <span class="key">"success"</span>: <span class="bool">true</span>, <span class="key">"entities_total"</span>: <span class="num">148</span>, <span class="key">"people_matched"</span>: <span class="num">120</span>, <span class="key">"promotions_linked"</span>: <span class="num">78</span>, <span class="key">"transactions_linked"</span>: <span class="num">420</span>, <span class="key">"orphaned_promotions"</span>: <span class="num">2</span>, <span class="key">"orphaned_transactions"</span>: <span class="num">12</span> }</pre>
      </div>
    </div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/consolidate/entities</span><span class="ep-desc">List all consolidated entity profiles</span></div></div>
    <div class="endpoint"><div class="ep-header"><span class="method GET">GET</span><span class="ep-path">/api/consolidate/log</span><span class="ep-desc">Consolidation run history (last 50)</span></div></div>
  </div>

</main>
</div>
</body>
</html>`;

router.get('/', (req, res) => res.send(HTML));

module.exports = router;
