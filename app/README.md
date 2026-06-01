Raúl E. Negrón Sabó
raul.negsab@gmail.com


# Venmito

A data platform for managing and analyzing people, transactions, transfers, and promotions. The application is capable of analyzing customer, transaction and transfer data. It has a feature to detect fraudulent or suspicious activity aswell as reports that allow insight into how promotions have resulted and how to move towards company growth.


Methodology:

I made a database using SQLite that i could then load the data into from the provided files. The data was consolidated to find matches between the data pools using their emails. Utilizing dates and revenue totals from the transactions the reports were able to be constructed. Noticing that there is a transfer file with money coming in and out i thought it would be a good idea to try to control what risky data or activity is passing through the app for the sake of keeping the data clean and auditing bad behavior. Any comment on how to improve my application is more than welcome. Thank You.


## Running the app

The frontend and backend are setup to run at the same time with the npm start command after the following setup:

You'll need Node.js 18+. From the project root:

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
npm start
```

Web app → http://localhost:4200  
API → http://localhost:3000

## Accounts

Two accounts are created automatically on first start:

- **admin@venmito.com** / `admin123` — full access
- **user@venmito.com** / `user123` — read-only access (no fraud, upload, settings, or user management)

---

## Consuming the data outside the app

There are two ways to access the data without using the web interface.

### REST API

The backend exposes a full REST API at `http://localhost:3000`. Every resource — people, transactions, transfers, promotions, reports, fraud results — has its own set of endpoints you can hit with any HTTP client (curl, Postman, Python requests, etc.).

To get started, log in to get your user info:

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@venmito.com", "password": "admin123"}'
```

Then call any endpoint freely:

```bash
curl http://localhost:3000/api/people
curl http://localhost:3000/api/transactions
curl http://localhost:3000/api/reports/promotion-trends
curl http://localhost:3000/api/reports/best-seller-by-store
```

The full list of endpoints with parameters and example responses is at **http://localhost:3000/api/docs**.

### CLI

If you'd rather skip the API entirely, the CLI talks directly to the SQLite database — no server needed:

```bash
cd backend

node cli.js stats                                           # overview of all counts and revenue
node cli.js people --search alice                           # search people by name, email, or phone
node cli.js transactions --store "Downtown"                 # filter transactions by store
node cli.js transfers --json                                # raw JSON output, pipe anywhere
node cli.js report top-items                                # best-selling items by revenue
node cli.js report promo-conversion                         # promotion response and conversion rates
node cli.js report top-senders                              # who's sending the most money
node cli.js export transactions --format csv --out out.csv  # export a full table to CSV or JSON
node cli.js help                                            # see all commands and options
```

The `--json` flag works on any command if you want to pipe the output into another tool like `jq`.
