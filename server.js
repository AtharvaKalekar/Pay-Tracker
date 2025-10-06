import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';

import { connectToDatabase } from './src/db.js';
import Payment from './src/models/payment.model.js';
import paymentsRouter from './src/routes/payments.js';
import dashboardRouter from './src/routes/dashboard.js';
import { requireAuth } from './src/auth/firebaseAdmin.js';
import devRouter from './src/routes/dev.js';
import reportsRouter from './src/routes/reports.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Serve homepage
app.get('/', (req, res) => {
  res.redirect('/index.html');
});

// (Removed) Public GET /payments: use auth-protected router instead

// API Routers
app.use('/payments', requireAuth, paymentsRouter);
app.use('/dashboard', requireAuth, dashboardRouter);
app.use('/reports', requireAuth, reportsRouter);
if (process.env.ENABLE_SEED === '1') {
  app.use('/dev', devRouter);
  console.log('Dev routes enabled at /dev (seeding allowed)');
}

// Start server after DB connects
connectToDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server listening on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server due to DB error:', err);
    process.exit(1);
  });



