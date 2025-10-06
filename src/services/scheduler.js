// Simple in-memory scheduling: FIFO queue by dueDate and a priority queue for urgent items (priority=1)

class Queue {
  constructor() {
    this.items = [];
  }
  enqueue(item) {
    this.items.push(item);
  }
  dequeue() {
    return this.items.shift();
  }
  isEmpty() {
    return this.items.length === 0;
  }
  peek() {
    return this.items[0];
  }
}

// Priority queue (min-heap by priority value). Lower number = higher priority.
class PriorityQueue {
  constructor() {
    this.items = [];
  }

  enqueue(item) {
    this.items.push(item);
    this.items.sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
  }

  dequeue() {
    return this.items.shift();
  }

  isEmpty() {
    return this.items.length === 0;
  }
}

export class PaymentScheduler {
  constructor() {
    this.fifoByDueDate = new Queue();
    this.priorityQueue = new PriorityQueue();
  }

  schedule(payment) {
    if (payment?.priority === 1) {
      this.priorityQueue.enqueue(payment);
    } else {
      // Insert into FIFO, sorted by due date
      this.fifoByDueDate.enqueue(payment);
      this.fifoByDueDate.items.sort((a, b) => new Date(a.date) - new Date(b.date));
    }
  }

  next() {
    if (!this.priorityQueue.isEmpty()) {
      return this.priorityQueue.dequeue();
    }
    if (!this.fifoByDueDate.isEmpty()) {
      return this.fifoByDueDate.dequeue();
    }
    return undefined;
  }

  snapshot() {
    return {
      priorityQueue: [...this.priorityQueue.items],
      fifoByDueDate: [...this.fifoByDueDate.items],
    };
  }
}

export const scheduler = new PaymentScheduler();


