# Priority Queue (Min-Heap)

## Definition
A Priority Queue is an abstract data structure where each element has an associated **priority**. Elements with higher priority are served before elements with lower priority, regardless of their insertion order.

In PayTrackr's implementation: **Lower number = Higher priority** (min-heap behavior)

## Real-World Analogy
- **Hospital Emergency Room**: Critical patients (high priority) are treated before minor injuries, even if they arrived later
- **Airport Security**: First class passengers (high priority) skip regular lines
- **OS Task Scheduler**: System tasks get higher priority than user tasks

## Visual Representation
```
Priority Queue (min-heap):
Priority: 1 (highest), 2 (medium), 3 (lowest)

INSERT(5, priority=2)  INSERT(10, priority=1)  INSERT(15, priority=3)
      [5:2]       →       [10:1]  [5:2]    →    [10:1]  [5:2]  [15:3]

DEQUEUE() → Returns 10 (priority 1, highest)
Result: [5:2]  [15:3]
```

## Operations
1. **enqueue(item)** - Insert element with its priority
2. **dequeue()** - Remove and return highest priority element
3. **peek()** - View highest priority element without removing
4. **isEmpty()** - Check if queue is empty

## Implementation in PayTrackr

### Code Location
`src/services/scheduler.js` (Lines 21-39)

### Full Implementation
```javascript
class PriorityQueue {
  constructor() {
    this.items = [];
  }

  enqueue(item) {
    this.items.push(item);  // Add new item
    // Sort by priority: lower number = higher priority
    this.items.sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
  }

  dequeue() {
    return this.items.shift();  // Remove highest priority (first after sort)
  }

  isEmpty() {
    return this.items.length === 0;
  }
}
```

### How It's Used in PayTrackr
The Priority Queue stores **urgent payments** (priority=1). When the payment scheduler needs to process the next payment:

1. Check Priority Queue first → Urgent payments processed immediately
2. If Priority Queue empty → Check regular FIFO queue

```javascript
// From PaymentScheduler
schedule(payment) {
  if (payment?.priority === 1) {
    this.priorityQueue.enqueue(payment);  // Urgent → Priority Queue
  } else {
    this.fifoByDueDate.enqueue(payment);  // Normal → Regular Queue
  }
}

next() {
  // Always check priority queue first
  if (!this.priorityQueue.isEmpty()) {
    return this.priorityQueue.dequeue();  // Process urgent payment
  }
  // Then check regular queue
  if (!this.fifoByDueDate.isEmpty()) {
    return this.fifoByDueDate.dequeue();
  }
  return undefined;
}
```

## Example Scenario

### Payment Flow
```javascript
const scheduler = new PaymentScheduler();

// Day 1: Three payments arrive
scheduler.schedule({ id: 'P1', priority: 3, amount: 5000, date: '2025-10-05' });
scheduler.schedule({ id: 'P2', priority: 2, amount: 3000, date: '2025-10-01' });
scheduler.schedule({ id: 'P3', priority: 1, amount: 7000, date: '2025-10-10' });

// Internal state:
// Priority Queue: [P3: priority 1]
// FIFO Queue: [P2: 10-01, P1: 10-05] (sorted by date)

// Processing order:
scheduler.next();  // → P3 (priority 1, urgent) - processed FIRST
scheduler.next();  // → P2 (due 10-01) - earliest due date
scheduler.next();  // → P1 (due 10-05)
```

### Why P3 is processed first
Even though:
- P2 has earlier due date (10-01 vs 10-10)
- P1 was added first

**P3 has priority=1 (urgent), so it jumps the queue!**

## Time & Space Complexity

### Current Implementation
| Operation | Time Complexity | Explanation |
|-----------|----------------|-------------|
| enqueue() | O(n log n) | Array.sort() after each insertion |
| dequeue() | O(n) | Array.shift() moves all elements |
| peek()    | O(1) | Direct access to first element |
| isEmpty() | O(1) | Check array length |
| **Space** | O(n) | Where n = number of elements |

### Optimal Implementation (Binary Heap)
| Operation | Time Complexity |
|-----------|----------------|
| enqueue() | O(log n) |
| dequeue() | O(log n) |
| peek()    | O(1) |

## Binary Heap Implementation (Optimal)

```javascript
class OptimalPriorityQueue {
  constructor() {
    this.heap = [];
  }

  enqueue(item) {
    this.heap.push(item);
    this.bubbleUp(this.heap.length - 1);  // O(log n)
  }

  dequeue() {
    if (this.isEmpty()) return undefined;
    
    const min = this.heap[0];
    const end = this.heap.pop();
    
    if (this.heap.length > 0) {
      this.heap[0] = end;
      this.bubbleDown(0);  // O(log n)
    }
    
    return min;
  }

  bubbleUp(index) {
    const element = this.heap[index];
    const priority = element.priority ?? 999;
    
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parent = this.heap[parentIndex];
      const parentPriority = parent.priority ?? 999;
      
      if (priority >= parentPriority) break;  // Correct position
      
      // Swap with parent
      this.heap[index] = parent;
      this.heap[parentIndex] = element;
      index = parentIndex;
    }
  }

  bubbleDown(index) {
    const length = this.heap.length;
    const element = this.heap[index];
    const priority = element.priority ?? 999;
    
    while (true) {
      let leftChildIndex = 2 * index + 1;
      let rightChildIndex = 2 * index + 2;
      let swapIndex = null;
      
      // Check left child
      if (leftChildIndex < length) {
        const leftChild = this.heap[leftChildIndex];
        const leftPriority = leftChild.priority ?? 999;
        if (leftPriority < priority) {
          swapIndex = leftChildIndex;
        }
      }
      
      // Check right child
      if (rightChildIndex < length) {
        const rightChild = this.heap[rightChildIndex];
        const rightPriority = rightChild.priority ?? 999;
        if (
          (swapIndex === null && rightPriority < priority) ||
          (swapIndex !== null && rightPriority < this.heap[swapIndex].priority)
        ) {
          swapIndex = rightChildIndex;
        }
      }
      
      if (swapIndex === null) break;  // Correct position
      
      // Swap
      this.heap[index] = this.heap[swapIndex];
      this.heap[swapIndex] = element;
      index = swapIndex;
    }
  }

  peek() {
    return this.heap[0];
  }

  isEmpty() {
    return this.heap.length === 0;
  }
}
```

### Binary Heap Structure
```
         [10:1]          ← Root (min priority)
        /      \
     [5:2]    [15:3]     ← Children
    /    \
 [20:4] [8:2]            ← Grandchildren

Array representation: [10, 5, 15, 20, 8]
Parent of index i: Math.floor((i-1)/2)
Left child of i: 2*i + 1
Right child of i: 2*i + 2
```

## Comparison: Sort vs Heap

### Sort-Based (Current)
```javascript
enqueue(item) {
  this.items.push(item);               // O(1)
  this.items.sort((a, b) => ...);      // O(n log n)
  // Total: O(n log n)
}
```
**Pros:** Simple to implement
**Cons:** Re-sorts entire array on every insert

### Heap-Based (Optimal)
```javascript
enqueue(item) {
  this.heap.push(item);     // O(1)
  this.bubbleUp(...);       // O(log n)
  // Total: O(log n)
}
```
**Pros:** Much faster for large datasets
**Cons:** More complex to implement

### Performance Comparison
For 1000 urgent payments:
- **Sort-based:** 1000 × O(1000 log 1000) ≈ 10 million operations
- **Heap-based:** 1000 × O(log 1000) ≈ 10,000 operations
- **Speedup:** ~1000x faster! 🚀

## Use Cases in PayTrackr

### 1. Urgent Payment Processing
```javascript
// Scenario: Critical vendor payment needed immediately
const urgentPayment = {
  id: 'URGENT-001',
  vendor: 'Critical Supplier',
  amount: 50000,
  priority: 1,  // Highest priority
  date: '2025-10-15'
};

scheduler.schedule(urgentPayment);
// This payment will be processed before ALL other payments,
// regardless of their due dates
```

### 2. Multi-Level Priorities
```javascript
// Priority levels in PayTrackr:
// 1 = Critical (immediate action required)
// 2 = High (process within 24h)
// 3 = Normal (process by due date)

// If multiple priority-1 payments exist, they're processed
// in the order they were added (FIFO within same priority)
```

### 3. Real-World Example
```
Timeline:
09:00 - Payment P1 added (priority 3, due 10-05)
10:00 - Payment P2 added (priority 2, due 10-01)
11:00 - Payment P3 added (priority 1, due 10-10)
12:00 - Payment P4 added (priority 1, due 10-08)

Processing order:
1. P3 (priority 1, added first among priority-1)
2. P4 (priority 1, added second among priority-1)
3. P2 (priority 2)
4. P1 (priority 3)
```

## Interview Questions

### Q1: What's the difference between a Priority Queue and a regular Queue?
**Answer:**
- **Regular Queue (FIFO)**: Order determined by insertion time
- **Priority Queue**: Order determined by priority value

Example: In a hospital, critical patients (high priority) are treated before minor cases, even if they arrive later.

### Q2: Why use a heap instead of sorting for Priority Queue?
**Answer:**
- **Sorting approach**: O(n log n) per insert, O(n) per delete
- **Heap approach**: O(log n) per insert, O(log n) per delete
- For dynamic data (frequent inserts/deletes), heap is much faster

### Q3: How would you implement a max-heap (highest value first)?
```javascript
// Min-heap (lower priority first)
this.items.sort((a, b) => a.priority - b.priority);

// Max-heap (higher priority first)
this.items.sort((a, b) => b.priority - a.priority);
```

### Q4: Can you have multiple elements with the same priority?
**Answer:** Yes! When priorities are equal:
- Current implementation: Maintains insertion order (stable sort)
- Heap implementation: Order undefined among equal priorities

## Common Mistakes

### 1. Forgetting to maintain heap property
```javascript
// ❌ Bad
enqueue(item) {
  this.heap.push(item);  // Just push, no rebalancing
}

// ✅ Good
enqueue(item) {
  this.heap.push(item);
  this.bubbleUp(this.heap.length - 1);  // Maintain heap property
}
```

### 2. Wrong priority comparison
```javascript
// ❌ Bad (treats higher number as higher priority)
sort((a, b) => b.priority - a.priority);

// ✅ Good (lower number = higher priority)
sort((a, b) => a.priority - b.priority);
```

## Practice Problems
1. Implement K largest elements using Priority Queue
2. Merge K sorted arrays using Priority Queue
3. Find median of data stream using two Priority Queues
4. Task Scheduler (LeetCode #621)

## Further Reading
- [Heap Visualization](https://visualgo.net/en/heap)
- [Priority Queue Applications](https://www.geeksforgeeks.org/applications-priority-queue/)
- [Dijkstra's Algorithm using Priority Queue](https://www.youtube.com/watch?v=pSqmAO-m7Lk)
