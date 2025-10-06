# Queue (FIFO) - First In First Out

## Definition
A Queue is a linear data structure that follows the **First-In-First-Out (FIFO)** principle. The first element added to the queue will be the first one to be removed.

## Real-World Analogy
Think of a queue like:
- **Line at a coffee shop**: First person in line gets served first
- **Print queue**: Documents sent to printer first get printed first
- **Customer service**: First caller in queue gets answered first

## Visual Representation
```
FRONT [10] [20] [30] [40] REAR
       ↑                  ↑
    dequeue()         enqueue()
```

## Operations
1. **enqueue(item)** - Add element to rear of queue
2. **dequeue()** - Remove and return element from front
3. **peek()** - View front element without removing
4. **isEmpty()** - Check if queue is empty

## Implementation in PayTrackr

### Code Location
`src/services/scheduler.js` (Lines 3-19)

### Full Implementation
```javascript
class Queue {
  constructor() {
    this.items = [];  // Use array to store queue elements
  }

  enqueue(item) {
    this.items.push(item);  // Add to end (rear)
  }

  dequeue() {
    return this.items.shift();  // Remove from beginning (front)
  }

  isEmpty() {
    return this.items.length === 0;
  }

  peek() {
    return this.items[0];  // View front without removing
  }
}
```

### How It's Used
The Queue in PayTrackr stores **non-urgent payments** ordered by their due date. When processing payments:

1. New payment arrives → `enqueue()` adds it to the queue
2. Queue is sorted by due date (earliest first)
3. Payment processor calls `dequeue()` to get the next payment to process

### Example Flow
```javascript
const paymentQueue = new Queue();

// Day 1: Add three payments
paymentQueue.enqueue({ id: 'P1', date: '2025-10-10', amount: 5000 });
paymentQueue.enqueue({ id: 'P2', date: '2025-10-08', amount: 3000 });
paymentQueue.enqueue({ id: 'P3', date: '2025-10-12', amount: 7000 });

// After sorting by date:
// FRONT [P2: 10-08] [P1: 10-10] [P3: 10-12] REAR

// Day 2: Process next payment
const nextPayment = paymentQueue.dequeue();
console.log(nextPayment);  // { id: 'P2', date: '2025-10-08', ... }

// Queue now:
// FRONT [P1: 10-10] [P3: 10-12] REAR
```

## Time & Space Complexity

| Operation | Time Complexity | Explanation |
|-----------|----------------|-------------|
| enqueue() | O(1) | Just append to array end |
| dequeue() | O(n) | Array.shift() moves all elements left |
| peek()    | O(1) | Direct array access |
| isEmpty() | O(1) | Check array length |
| **Space** | O(n) | Where n = number of elements |

### Optimization Note
The current implementation uses `Array.shift()` which is O(n). For better performance:
- Use **circular array** with head/tail pointers → O(1) dequeue
- Use **linked list** → O(1) for both enqueue and dequeue

## Improved Implementation (Optional)
```javascript
class OptimizedQueue {
  constructor() {
    this.items = {};
    this.front = 0;
    this.rear = 0;
  }

  enqueue(item) {
    this.items[this.rear] = item;
    this.rear++;
  }

  dequeue() {
    if (this.isEmpty()) return undefined;
    const item = this.items[this.front];
    delete this.items[this.front];
    this.front++;
    return item;
  }

  isEmpty() {
    return this.front === this.rear;
  }

  peek() {
    return this.items[this.front];
  }
}
```
**Benefit:** O(1) for all operations!

## Interview Questions

### Q1: When would you use a Queue instead of a Stack?
**Answer:** Use Queue when order matters and you need FIFO behavior:
- Task scheduling (process tasks in order received)
- BFS graph traversal
- Request handling in servers
- Print job management

### Q2: What's the difference between Queue and Priority Queue?
**Answer:** 
- **Queue**: Strictly FIFO - order determined by arrival time
- **Priority Queue**: Order determined by priority value - higher priority items processed first regardless of arrival time

In PayTrackr, we use both:
- Regular Queue → for normal payments (by date)
- Priority Queue → for urgent payments (by priority number)

### Q3: How would you implement a queue using two stacks?
```javascript
class QueueUsingStacks {
  constructor() {
    this.inbox = [];   // For enqueue
    this.outbox = [];  // For dequeue
  }

  enqueue(item) {
    this.inbox.push(item);
  }

  dequeue() {
    if (this.outbox.length === 0) {
      // Transfer all from inbox to outbox (reverses order)
      while (this.inbox.length > 0) {
        this.outbox.push(this.inbox.pop());
      }
    }
    return this.outbox.pop();
  }
}
```

## Use Cases in PayTrackr

1. **Payment Scheduling**
   - Non-urgent payments are queued
   - Processed in order of due date
   - Ensures fair processing order

2. **FIFO Order Guarantee**
   - If two payments have same due date
   - The one added first is processed first
   - Maintains predictable behavior

3. **Integration with Priority Queue**
```javascript
// In PaymentScheduler
next() {
  if (!this.priorityQueue.isEmpty()) {
    return this.priorityQueue.dequeue();  // Urgent first
  }
  if (!this.fifoByDueDate.isEmpty()) {
    return this.fifoByDueDate.dequeue();  // Then by date
  }
  return undefined;  // Nothing to process
}
```

## Common Mistakes to Avoid

1. **Not checking isEmpty() before dequeue**
```javascript
// ❌ Bad
const item = queue.dequeue();  // May return undefined

// ✅ Good
if (!queue.isEmpty()) {
  const item = queue.dequeue();
  process(item);
}
```

2. **Modifying queue during iteration**
```javascript
// ❌ Bad
while (!queue.isEmpty()) {
  const item = queue.dequeue();
  if (condition) {
    queue.enqueue(item);  // May cause infinite loop
  }
}

// ✅ Good
const tempQueue = new Queue();
while (!queue.isEmpty()) {
  const item = queue.dequeue();
  if (condition) {
    tempQueue.enqueue(item);
  }
}
```

## Practice Problems

1. Implement a method to reverse a queue
2. Check if a queue is a palindrome
3. Implement a queue with max size (circular buffer)
4. Sort a queue using only queue operations

## Further Reading
- [Queue Visualization](https://visualgo.net/en/list)
- [LeetCode Queue Problems](https://leetcode.com/tag/queue/)
- [GeeksForGeeks - Queue Data Structure](https://www.geeksforgeeks.org/queue-data-structure/)
