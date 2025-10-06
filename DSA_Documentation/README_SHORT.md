# DSA Summary (Concise)

This short README summarizes the data structures, algorithms, and their usage in the project.

---

## 1) Problem–Solution Fit

- **Priority Queue + Queue** (`src/services/scheduler.js`)
  - Models operational reality: urgent payments first, FIFO otherwise.
  - Clean abstraction for background processing order.
- **Hash Map + String Matching** (`src/utils/categorize.js`)
  - Fast, explainable auto-categorization by keywords.
  - Low overhead, good for MVP; easy to override.
- **Dynamic Query Building + Sorting + Pagination** (`src/routes/payments.js`)
  - Flexible filtering UX: category/department/vendor/date/priority.
  - Predictable performance with indexes.
- **Aggregation Pipelines** (`src/routes/dashboard.js`, `src/routes/reports.js`)
  - Suited for analytics: grouping, trends, Pareto, stability metrics.

---

## 2) Efficiency & Optimization

- **PriorityQueue (binary heap)**
  - push/pop: O(log n); peek: O(1); space: O(n)
- **Queue (array with head index)**
  - enqueue/dequeue: O(1) amortized; space: O(n)
- **Hash Map lookup**
  - average O(1); space: O(k) for keywords
- **String matching (naive includes/regex)**
  - O(T · K) where T=text length, K=keywords; space: O(1)
- **Dynamic queries + indexes**
  - Lookup: O(log N + R) with index; worst O(N) w/o index; space: O(1)
- **Pagination (skip/limit)**
  - Per page: O(pageSize); deep pages pay O(skip + limit)
- **Sort**
  - In-DB O(N log N); with supporting index it can stream efficiently
- **Aggregation pipelines**
  - Typically O(M) for matched docs + grouping/sort cost; heavy ops reduced by `$match` on indexed fields

### Alternatives to consider
- **Categorization:** Aho–Corasick/trie (O(T + matches)) or BM25/embeddings for semantic relevance.
- **Pagination:** Cursor (seek) pagination using `{ date, _id }` to avoid large `skip`.
- **Scheduling:** Time-decayed priority or multi-queue with fair round-robin to avoid starvation.
- **Pre-aggregation:** Daily materialized summaries to accelerate reports at large scale.

---

## 3) Implementation Accuracy

- **Correctness**
  - Heap invariant maintained in `PriorityQueue` (`#siftUp/#siftDown`).
  - `autoCategorize()` defaults safely; case-insensitive; returns `Uncategorized` if no match.
  - Query params validated and normalized (`parseInt`, date range build) before querying.
  - Reports handle empty periods with fallback to latest data or all-time.
- **Edge cases**
  - Empty datasets; unknown keywords; large page numbers; unauthorized status changes; null/undefined fields.

---

## 4) Code Quality & Modularity

- **Separation**: `services/` (scheduling), `utils/` (categorization), `routes/` (I/O + DB), `models/` (schemas).
- **Reusability**: Pure helpers; lean, composable routers; consistent error handling.
- **Documentation**: Clear naming; simple abstractions that map to business needs.

### Key snippets from the project

PriorityQueue (heap) — `src/services/scheduler.js`
```js
class PriorityQueue {
  constructor(compare = (a, b) => a.priority - b.priority) {
    this.data = [];
    this.compare = compare;
  }
  push(item) { this.data.push(item); this.#siftUp(this.data.length - 1); }
  pop() {
    if (!this.data.length) return undefined;
    const top = this.data[0], last = this.data.pop();
    if (this.data.length) { this.data[0] = last; this.#siftDown(0); }
    return top;
  }
  #siftUp(i){ while(i>0){ const p=(i-1)>>1; if(this.compare(this.data[i],this.data[p])>=0) break; [this.data[i],this.data[p]]=[this.data[p],this.data[i]]; i=p; } }
  #siftDown(i){ const n=this.data.length; while(true){ let l=i*2+1,r=l+1,s=i; if(l<n&&this.compare(this.data[l],this.data[s])<0) s=l; if(r<n&&this.compare(this.data[r],this.data[s])<0) s=r; if(s===i) break; [this.data[i],this.data[s]]=[this.data[s],this.data[i]]; i=s; } }
}
```

Auto-categorization — `src/utils/categorize.js`
```js
const keywordToCategory = new Map([
  ['aws', 'Cloud'], ['gcp', 'Cloud'], ['azure', 'Cloud'],
  ['google ads', 'Marketing'], ['facebook ads', 'Marketing'],
  ['salary', 'Payroll'], ['payroll', 'Payroll'], ['rent', 'Office'],
]);

export function autoCategorize(text = '') {
  const t = text.toLowerCase();
  for (const [k, cat] of keywordToCategory.entries()) {
    if (t.includes(k)) return cat;
  }
  return 'Uncategorized';
}
```

Dynamic query + pagination — `src/routes/payments.js`
```js
router.get('/', async (req, res) => {
  const { page, limit, category, department, vendor, type, priority, status, recurring, from, to } = req.query || {};
  const q = {};
  if (category) q.category = category;
  if (department) q.department = department;
  if (vendor) q.vendor = vendor;
  if (type) q.type = type;
  if (priority) q.priority = parseInt(priority, 10);
  if (status) q.status = status;
  if (recurring) q.isRecurring = (recurring === 'true');
  if (from || to) { q.date = {}; if (from) q.date.$gte = new Date(from); if (to) q.date.$lte = new Date(to); }

  const cursor = Payment.find(q).sort({ date: -1 }).lean();
  if (page && limit) {
    const p = Math.max(1, parseInt(page, 10));
    const l = Math.max(1, parseInt(limit, 10));
    const [items, total] = await Promise.all([cursor.skip((p - 1) * l).limit(l), Payment.countDocuments(q)]);
    return res.json({ items, total, page: p, pages: Math.ceil(total / l) });
  }
  res.json(await cursor);
});
```

Aggregation (monthly category breakdown) — `src/routes/reports.js`
```js
await Payment.aggregate([
  { $match: { date: { $gte: startDate, $lte: endDate } } },
  { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 }, avgAmount: { $avg: '$amount' } } },
  { $sort: { total: -1 } },
  { $project: { _id: 0, category: '$_id', total: 1, count: 1, avgAmount: { $round: ['$avgAmount', 2] } } },
]);
```

---

## 5) Testing & Innovation

- **Tests to prioritize**
  - Unit: PriorityQueue ordering; autoCategorize keyword matrix; query builder (param fuzzing).
  - Integration: Pipeline outputs for fixtures (monthly summary, dept-wise, vendor Pareto, recurring split).
  - Edge: Empty month → latest/all-time fallback; huge page index; invalid dates; role-gated updates.
  - Performance: Load-test vendor report and pending/overdue with 100k docs; confirm index usage.
- **Innovation**
  - Hybrid approach: DSA for operation (queues) + DB-native analytics (pipelines).
  - Actionable metrics: MoM change, Pareto 80/20, stability via coefficient of variation.

---


