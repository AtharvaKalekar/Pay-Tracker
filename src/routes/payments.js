import express from 'express';
import Payment from '../models/payment.model.js';
import { autoCategorize } from '../utils/categorize.js';
import { scheduler } from '../services/scheduler.js';
import admin from '../auth/firebaseAdmin.js';

const router = express.Router();

// POST /payments → Add a new payment (auto-categorize)
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    // Auto-categorize from text fields
    const inferredCategory =
      body.category || autoCategorize(`${body.description || ''} ${body.vendor || ''} ${body.notes || ''}`);

    const payment = await Payment.create({
      paymentId: body.paymentId,
      amount: body.amount,
      date: body.date ? new Date(body.date) : new Date(),
      category: inferredCategory || 'Uncategorized',
      department: body.department || 'General',
      vendor: body.vendor || 'Unknown',
      priority: body.priority ?? 3,
      status: body.status || 'pending',
      type: body.type || undefined,
      isRecurring: Boolean(body.isRecurring),
      recurrenceRule: body.recurrenceRule || undefined,
      notes: body.notes || undefined,
    });

    // Schedule for processing
    scheduler.schedule(payment.toObject());

    // Publish to Firestore for realtime updates (optional)
    try {
      if (admin?.apps?.length) {
        const db = admin.firestore();
        await db.collection('payments').doc(String(payment._id)).set({
          paymentId: payment.paymentId,
          amount: payment.amount,
          date: payment.date,
          category: payment.category,
          department: payment.department,
          vendor: payment.vendor,
          priority: payment.priority,
          status: payment.status,
          updatedAt: new Date(),
        });
      }
    } catch (e) {
      // Non-fatal: log only
      console.warn('Firestore publish skipped:', e?.message || e);
    }

    res.status(201).json(payment);
  } catch (error) {
    console.error('Failed to create payment', error);
    if (error && (error.code === 11000 || error.code === '11000')) {
      return res.status(409).json({ error: 'Duplicate paymentId. Use a unique paymentId.' });
    }
    res.status(400).json({ error: error?.message || 'Failed to create payment' });
  }
});

// GET /payments → Fetch all payments
router.get('/', async (req, res) => {
  try {
    const {
      page,
      limit,
      category,
      department,
      vendor,
      type,
      priority,
      status,
      recurring,
      from,
      to,
    } = req.query || {};

    const q = {};
    if (category) q.category = category;
    if (department) q.department = department;
    if (vendor) q.vendor = vendor;
    if (type) q.type = type;
    if (priority) q.priority = Number(priority);
    if (status) q.status = status;
    if (recurring === 'true') q.isRecurring = true;
    if (recurring === 'false') q.isRecurring = false;
    if (from || to) {
      q.date = {};
      if (from) q.date.$gte = new Date(from);
      if (to) q.date.$lte = new Date(to);
    }

    const cursor = Payment.find(q).sort({ date: -1 });
    if (page && limit) {
      const p = Math.max(1, parseInt(page, 10));
      const l = Math.max(1, parseInt(limit, 10));
      const [items, total] = await Promise.all([
        cursor.skip((p - 1) * l).limit(l).lean(),
        Payment.countDocuments(q),
      ]);
      return res.json({ items, total, page: p, pages: Math.ceil(total / l) });
    }
    const items = await cursor.lean();
    res.json(items);
  } catch (error) {
    console.error('Failed to fetch payments', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// PUT /payments/:id → Update status
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    // Role-based authorization: only managers can approve (mark processed)
    const role = (req.user && req.user.role) ? req.user.role : 'employee';
    if (status === 'processed' && role !== 'manager') {
      return res.status(403).json({ error: 'Only managers can approve payments' });
    }

    const updated = await Payment.findByIdAndUpdate(id, { $set: { status } }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Payment not found' });
    res.json(updated);
  } catch (error) {
    console.error('Failed to update payment', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
});

// Queue endpoints (optional helpers)
router.get('/_schedule/next', (req, res) => {
  const next = scheduler.next();
  res.json(next || null);
});

router.get('/_schedule/snapshot', (req, res) => {
  res.json(scheduler.snapshot());
});

export default router;


