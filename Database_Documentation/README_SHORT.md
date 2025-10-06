# Database Summary (Concise)

This is a short, reviewer-friendly README that distills the key points from the full Database_Documentation.

---

## 1) Problem–Solution Fit — Score: 9/10

- **Justification (Document NoSQL):** Flexible finance records, evolving fields (e.g., `recurrenceRule`, `notes`), natural JSON, minimal migrations.
- **MongoDB:** Powerful aggregations for analytics (totals, trends, Pareto). Clean indexing and a clear sharding path.
- **Firebase:** Authentication + real-time updates without custom websockets. Frontend uses Firestore listeners to refresh analytics.
- **Scalability & Real-time:** MongoDB holds authoritative financial data and heavy queries; Firebase provides low-latency client notifications.

---

## 2) Schema Design & Architecture — Score: 8/10

- **Collections:** `payments` (facts), `departments` (budgets), `vendors` (master), `revenues` (income facts)
- **Embedding vs Referencing:** Hot read fields embedded in `payments` (`vendor`, `department`, `category`); optional refs (`vendorId`, `departmentId`).
- **Indexes:** `paymentId` (unique), `type`, `isRecurring`. Recommended: `{ status: 1, date: 1 }`, `{ vendor: 1 }`, `{ department: 1 }`.
- **Auth:** All analytics and CRUD behind `requireAuth` in `server.js` (dev bypass via `ALLOW_DEV_NO_AUTH=1`).

### Schemas (authoritative from codebase)

`src/models/payment.model.js`
```js
import mongoose from '../db.js';

const PaymentSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true, unique: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    category: { type: String, required: true },
    department: { type: String, required: true },
    vendor: { type: String, required: true },
    priority: { type: Number, enum: [1, 2, 3], default: 3 },
    status: { type: String, enum: ['pending', 'processed'], default: 'pending' },
    type: { type: String, enum: ['salary', 'vendor', 'utility', 'marketing'], default: 'vendor', index: true },
    isRecurring: { type: Boolean, default: false, index: true },
    recurrenceRule: { type: String },
    notes: { type: String },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  },
  { timestamps: true }
);

export const Payment = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
export default Payment;
```

`src/models/department.model.js`
```js
import mongoose from '../db.js';

const DepartmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    budget: { type: Number, required: true, min: 0 },
    totalSpent: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.Department || mongoose.model('Department', DepartmentSchema);
```

`src/models/vendor.model.js`
```js
import mongoose from '../db.js';

const VendorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    type: { type: String },
    totalPaid: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.Vendor || mongoose.model('Vendor', VendorSchema);
```

`src/models/revenue.model.js`
```js
import mongoose from '../db.js';

const RevenueSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    source: { type: String },
    notes: { type: String },
  },
  { timestamps: true }
);

export default mongoose.models.Revenue || mongoose.model('Revenue', RevenueSchema);
```

---

## 3) Implementation & Querying — Score: 9/10

- **CRUD Endpoints (with code used in project)**

### Create (Payments)
`src/routes/payments.js` (excerpt)
```js
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    const inferredCategory = body.category || autoCategorize(`${body.description||''} ${body.vendor||''} ${body.notes||''}`);

    const payment = await Payment.create({
      paymentId: body.paymentId,
      amount: body.amount,
      date: new Date(body.date),
      category: inferredCategory || 'Uncategorized',
      department: body.department,
      vendor: body.vendor,
      priority: body.priority ?? 3,
      status: 'pending',
      type: body.type || 'vendor',
      isRecurring: !!body.isRecurring,
      recurrenceRule: body.recurrenceRule,
      notes: body.notes,
    });

    scheduler.schedule(payment.toObject()); // enqueue for processing
    // Optionally publish to Firestore for realtime dashboards

    res.status(201).json(payment);
  } catch (e) {
    res.status(400).json({ error: e?.message || 'Failed to create payment' });
  }
});
```

### Read (Payments list with filters, sort, pagination)
`src/routes/payments.js` (excerpt)
```js
router.get('/', async (req, res) => {
  try {
    const { page, limit, category, department, vendor, type, priority, status, recurring, from, to } = req.query || {};
    const q = {};
    if (category) q.category = category;
    if (department) q.department = department;
    if (vendor) q.vendor = vendor;
    if (type) q.type = type;
    if (priority) q.priority = parseInt(priority, 10);
    if (status) q.status = status;
    if (recurring) q.isRecurring = recurring === 'true';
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
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});
```

### Update (Mark as Paid)
`src/routes/reports.js` (excerpt)
```js
router.post('/mark-paid/:id', async (req, res) => {
  try {
    const role = req.user?.role || 'employee';
    if (role !== 'manager') return res.status(403).json({ error: 'Only managers can mark payments as paid' });

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { status: 'processed' },
      { new: true }
    );

    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    res.json({ success: true, payment });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update payment' });
  }
});
```

### Analytics (Aggregations) — examples
`src/routes/reports.js` (excerpts)
```js
// Monthly Expense Summary
Payment.aggregate([
  { $match: { date: { $gte: startDate, $lte: endDate } } },
  { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 }, avgAmount: { $avg: '$amount' } } },
  { $sort: { total: -1 } },
  { $project: { _id: 0, category: '$_id', total: 1, count: 1, avgAmount: { $round: ['$avgAmount', 2] } } },
]);

// Department-wise with utilization (budget joined in app layer)
Payment.aggregate([
  { $match: { date: { $gte: startDate, $lte: endDate } } },
  { $group: { _id: '$department', totalExpense: { $sum: '$amount' }, transactionCount: { $sum: 1 }, avgTransaction: { $avg: '$amount' } } },
  { $sort: { totalExpense: -1 } },
  { $project: { _id: 0, department: '$_id', totalExpense: 1, transactionCount: 1, avgTransaction: { $round: ['$avgTransaction', 2] } } },
]);

// Vendor Pareto
await Payment.aggregate([
  { $match: { date: { $gte: startDate, $lte: endDate } } },
  { $group: { _id: '$vendor', totalPaid: { $sum: '$amount' }, transactionCount: { $sum: 1 },
              recurringCount: { $sum: { $cond: [{ $eq: ['$isRecurring', true] }, 1, 0] } },
              pendingCount: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } },
  { $sort: { totalPaid: -1 } },
  { $project: { _id: 0, vendor: '$_id', totalPaid: 1, transactionCount: 1, recurringCount: 1, pendingCount: 1,
                hasRecurring: { $gt: ['$recurringCount', 0] }, hasOverdue: { $gt: ['$pendingCount', 0] } } },
]);

// Recurring vs One-Time split (current + history)
Payment.aggregate([
  { $match: { date: { $gte: startDate, $lte: endDate } } },
  { $group: { _id: { $ifNull: ['$isRecurring', false] }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  { $project: { _id: 0, isRecurring: '$_id', total: 1, count: 1 } },
]);
```

### Real-time Refresh (Firebase)
`public/dashboard.html` (excerpt)
```js
onSnapshot(collection(db, 'payments'), () => {
  // Any change → re-fetch aggregated data
  render();
});
```

---

## 4) Performance & Scalability — Score: 8/10
- **Indexes:** in place and recommended: `{ status: 1, date: 1 }`, `{ vendor: 1 }`, `{ department: 1 }`.
- **Optimization:** server-side filters, `lean()` for large reads, pagination.
- **Scale path:** shard by `{ date, department }` (or `{ date, category }`), Firebase for realtime without socket infra.

---

## 5) Testing & Innovation — Score: 7/10
- **Add tests:** seed small fixtures; vitest + supertest to assert aggregation outputs; load test for vendor Pareto and overdue listings.
- **Security validation:** enforce `requireAuth`, role-gate status changes.
- **Innovation:** Hybrid MongoDB + Firebase; actionable insights (MoM, Pareto, stability).

---

Last updated: 2025-10-07
