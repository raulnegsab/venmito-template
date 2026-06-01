const express = require('express');
const cors = require('cors');
const authRouter   = require('./routes/auth');
const docsRouter   = require('./routes/docs');
const usersRouter = require('./routes/users');
const peopleRouter = require('./routes/people');
const promotionsRouter = require('./routes/promotions');
const transactionsRouter = require('./routes/transactions');
const transfersRouter = require('./routes/transfers');
const uploadRouter = require('./routes/upload');
const devRouter = require('./routes/dev');
const reportsRouter = require('./routes/reports');
const { router: consolidateRouter } = require('./routes/consolidate');
const fraudRouter     = require('./routes/fraud');
const dashboardRouter = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ message: 'Xtillion API is running', version: '1.0.0' });
});

app.use('/api/auth',  authRouter);
app.use('/api/docs',  docsRouter);
app.use('/api/users', usersRouter);
app.use('/api/people', peopleRouter);
app.use('/api/promotions', promotionsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/transfers', transfersRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/consolidate', consolidateRouter);
app.use('/api/fraud', fraudRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/dev', devRouter);
app.use('/api/reports', reportsRouter);

// Global JSON error handler — catches anything that falls through without a response
app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
