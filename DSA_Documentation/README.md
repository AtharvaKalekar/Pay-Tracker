# Data Structures & Algorithms Used in PayTrackr

This document explains all the DSA concepts implemented in the Finance Team Expense Management System (PayTrackr).

## Table of Contents
1. [Queue (FIFO)](#1-queue-fifo)
2. [Priority Queue](#2-priority-queue)
3. [Hash Map (Dictionary)](#3-hash-map-dictionary)
4. [Sorting Algorithms](#4-sorting-algorithms)
5. [Pagination Algorithm](#5-pagination-algorithm)
6. [Dynamic Query Building](#6-dynamic-query-building)
7. [String Matching/Pattern Search](#7-string-matchingpattern-search)

---

## 1. Queue (FIFO)
**File:** `src/services/scheduler.js`

### Theory
A Queue is a linear data structure that follows First-In-First-Out (FIFO) principle. Elements are added at the rear (enqueue) and removed from the front (dequeue).

### Implementation in PayTrackr
```javascript
class Queue {
  constructor() {
    this.items = [];
  }
  enqueue(item) {
    this.items.push(item);  // O(1) - Add to end
  }
  dequeue() {
    return this.items.shift();  // O(n) - Remove from front
  }
  isEmpty() {
    return this.items.length === 0;  // O(1)
  }
  peek() {
    return this.items[0];  // O(1) - View front without removing
  }
}
```

### Usage
Used in `PaymentScheduler` to maintain payments sorted by due date. Payments are processed in the order they were added (after sorting by date).

**Time Complexity:**
- Enqueue: O(1)
- Dequeue: O(n) due to array shift
- Peek: O(1)

**Space Complexity:** O(n) where n is number of payments

---

## 2. Priority Queue
**File:** `src/services/scheduler.js`

### Theory
A Priority Queue is an abstract data type where each element has a priority. Elements with higher priority are served before elements with lower priority. In this implementation, lower priority number = higher priority (min-heap behavior).

### Implementation in PayTrackr
```javascript
class PriorityQueue {
  constructor() {
    this.items = [];
  }

  enqueue(item) {
    this.items.push(item);
    // Sort after insertion - simple but not optimal
    this.items.sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
  }

  dequeue() {
    return this.items.shift();  // Remove highest priority (lowest number)
  }

  isEmpty() {
    return this.items.length === 0;
  }
}
```

### Usage
Urgent payments (priority=1) are stored in this queue and are always processed before regular payments in the FIFO queue.

**Time Complexity:**
- Enqueue: O(n log n) due to sorting
- Dequeue: O(n) due to array shift
- Note: A proper heap implementation would be O(log n) for both

**Space Complexity:** O(n) where n is number of urgent payments

**Real-world Application:** 
In PayTrackr, if a payment has priority=1 (urgent), it goes to the priority queue and will be processed before all non-urgent payments, regardless of due date.

---

## 3. Hash Map (Dictionary)
**File:** `src/utils/categorize.js`

### Theory
A Hash Map (or Map in JavaScript) stores key-value pairs with average O(1) lookup time. It uses a hash function to compute an index for storing/retrieving values.

### Implementation in PayTrackr
```javascript
const keywordToCategory = new Map([
  ['salary', 'Payroll'],
  ['payroll', 'Payroll'],
  ['wage', 'Payroll'],
  ['electricity', 'Utilities'],
  ['power', 'Utilities'],
  ['water', 'Utilities'],
  ['internet', 'Utilities'],
  ['rent', 'Rent'],
  ['maintenance', 'Maintenance'],
  ['software', 'Software'],
  ['subscription', 'Software'],
  ['marketing', 'Business Development'],
  ['ads', 'Business Development'],
  ['advertising', 'Business Development'],
]);
```

### Usage
Auto-categorization: When a payment description contains keywords like "salary" or "electricity", the system instantly looks up the appropriate category.

**Time Complexity:**
- Lookup: O(1) average
- Insertion: O(1) average
- Iteration (for matching): O(m) where m is number of keywords

**Space Complexity:** O(m) where m is number of keyword-category pairs

**Real-world Example:**
```javascript
// Payment with notes: "Staff payroll for October"
// → Matches "payroll" → Categorized as "Payroll"
```

---

## 4. Sorting Algorithms
**Files:** `src/services/scheduler.js`, `src/routes/payments.js`

### Theory
Sorting arranges elements in a specific order (ascending/descending). JavaScript's `Array.sort()` uses TimSort (hybrid of merge sort and insertion sort).

### Implementation in PayTrackr

#### A. Sort by Priority (Ascending)
```javascript
this.items.sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
```
**Usage:** Priority queue - lower priority number comes first

#### B. Sort by Date (Chronological)
```javascript
this.fifoByDueDate.items.sort((a, b) => new Date(a.date) - new Date(b.date));
```
**Usage:** FIFO queue - earlier due dates are processed first

#### C. Sort by Date (Reverse Chronological)
```javascript
Payment.find(q).sort({ date: -1 })
```
**Usage:** Payments API - newest payments appear first in the list

**Time Complexity:** O(n log n) for all sorting operations

**Space Complexity:** O(n) for merge sort portions

---

## 5. Pagination Algorithm
**File:** `src/routes/payments.js`

### Theory
Pagination divides large datasets into smaller pages for efficient data transfer and UI rendering. Uses skip-limit pattern.

### Implementation in PayTrackr
```javascript
if (page && limit) {
  const p = Math.max(1, parseInt(page, 10));  // Ensure page >= 1
  const l = Math.max(1, parseInt(limit, 10));  // Ensure limit >= 1
  
  const [items, total] = await Promise.all([
    cursor.skip((p - 1) * l).limit(l).lean(),  // Skip to page, limit results
    Payment.countDocuments(q),  // Total count for pagination UI
  ]);
  
  return res.json({ 
    items, 
    total, 
    page: p, 
    pages: Math.ceil(total / l)  // Total pages calculation
  });
}
```

### Formula
- **Skip:** `(page - 1) × limit`
- **Total Pages:** `Math.ceil(total_items / limit)`

**Example:**
```
Total payments: 100
Limit: 10 per page
Page 3 request:
  Skip: (3-1) × 10 = 20
  Limit: 10
  Returns: items 21-30
  Total pages: ceil(100/10) = 10
```

**Time Complexity:** 
- Skip: O(n) in worst case (database dependent)
- Limit: O(k) where k is limit
- Count: O(n) with index optimization

**Space Complexity:** O(k) where k is the page size

---

## 6. Dynamic Query Building
**File:** `src/routes/payments.js`

### Theory
Dynamic query building constructs database queries conditionally based on available parameters. This pattern avoids multiple query methods for different filter combinations.

### Implementation in PayTrackr
```javascript
const q = {};  // Initialize empty query object

// Conditionally add filters
if (category) q.category = category;
if (department) q.department = department;
if (vendor) q.vendor = vendor;
if (type) q.type = type;
if (priority) q.priority = Number(priority);
if (status) q.status = status;

// Boolean filters
if (recurring === 'true') q.isRecurring = true;
if (recurring === 'false') q.isRecurring = false;

// Range queries
if (from || to) {
  q.date = {};
  if (from) q.date.$gte = new Date(from);  // Greater than or equal
  if (to) q.date.$lte = new Date(to);      // Less than or equal
}

// Execute query
const items = await Payment.find(q).sort({ date: -1 });
```

### Usage Examples
```javascript
// Query 1: Only status filter
GET /payments?status=pending
→ { status: 'pending' }

// Query 2: Multiple filters
GET /payments?status=pending&department=IT&priority=1
→ { status: 'pending', department: 'IT', priority: 1 }

// Query 3: Date range
GET /payments?from=2025-01-01&to=2025-01-31
→ { date: { $gte: Date(2025-01-01), $lte: Date(2025-01-31) } }
```

**Time Complexity:** O(1) for query building, O(n) for execution (with index optimization can be O(log n))

**Space Complexity:** O(f) where f is number of filters

---

## 7. String Matching/Pattern Search
**File:** `src/utils/categorize.js`

### Theory
String matching finds occurrences of a pattern within a text. This implementation uses JavaScript's built-in `includes()` which typically uses Boyer-Moore or similar algorithm internally.

### Implementation in PayTrackr
```javascript
export function autoCategorize(text) {
  if (!text) return undefined;
  
  const lower = String(text).toLowerCase();  // Case-insensitive matching
  
  // Iterate through keyword-category map
  for (const [keyword, category] of keywordToCategory.entries()) {
    if (lower.includes(keyword)) {  // O(n*m) substring search
      return category;
    }
  }
  
  return undefined;  // No match found
}
```

### Algorithm Flow
1. Convert input text to lowercase (normalization)
2. Iterate through each keyword in the map
3. Check if keyword exists as substring in text
4. Return first matching category
5. If no match, return undefined → defaults to "Uncategorized"

### Usage Example
```javascript
autoCategorize("Staff payroll for October")
// → Checks: 'salary' ✗, 'payroll' ✓
// → Returns: 'Payroll'

autoCategorize("electricity and internet charges")
// → Checks: 'salary' ✗, ..., 'electricity' ✓
// → Returns: 'Utilities'

autoCategorize("Random expense")
// → No keyword match
// → Returns: undefined → 'Uncategorized'
```

**Time Complexity:** 
- Worst case: O(m × n × k) where:
  - m = number of keywords
  - n = length of input text
  - k = length of keyword
- Average case: O(m × n) if keywords are short

**Space Complexity:** O(1) excluding the input/map

---

## Summary Table

| DSA | Location | Time Complexity | Space Complexity | Use Case |
|-----|----------|----------------|------------------|----------|
| Queue | scheduler.js | Enqueue: O(1), Dequeue: O(n) | O(n) | FIFO payment processing by date |
| Priority Queue | scheduler.js | Enqueue: O(n log n), Dequeue: O(n) | O(n) | Urgent payment prioritization |
| Hash Map | categorize.js | Lookup: O(1) | O(m) | Fast category lookup |
| Sorting | scheduler.js, payments.js | O(n log n) | O(n) | Order by priority/date |
| Pagination | payments.js | O(n) | O(k) | Efficient data loading |
| Query Building | payments.js | Build: O(1), Execute: O(n) | O(f) | Dynamic filtering |
| String Matching | categorize.js | O(m × n) | O(1) | Auto-categorization |

---

## Potential Optimizations

1. **Priority Queue:** Replace sort-based implementation with true min-heap (binary heap) for O(log n) operations
2. **Queue Dequeue:** Use circular array or linked list to achieve O(1) dequeue
3. **String Matching:** Use Trie data structure for O(n) prefix matching instead of O(m × n) substring search
4. **Caching:** Add LRU cache for frequently accessed payments/categories

---

## Learning Resources

- **Queue & Priority Queue:** [Visualgo - Queue](https://visualgo.net/en/list)
- **Hash Map:** [Visualgo - Hash Table](https://visualgo.net/en/hashtable)
- **Sorting:** [Sorting Algorithms Visualization](https://www.toptal.com/developers/sorting-algorithms)
- **Pagination:** [Database Pagination Patterns](https://use-the-index-luke.com/sql/partial-results/fetch-next-page)
