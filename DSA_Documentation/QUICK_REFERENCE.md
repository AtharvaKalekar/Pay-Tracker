# DSA Quick Reference - PayTrackr

## 📚 Documentation Structure

1. **README.md** - Complete overview of all DSA concepts
2. **1_Queue.md** - FIFO queue for payment scheduling
3. **2_PriorityQueue.md** - Urgent payment prioritization
4. **3_HashMap_StringMatching.md** - Auto-categorization system

---

## 🎯 Quick Lookup Table

| DSA | File | Use Case | Time Complexity |
|-----|------|----------|----------------|
| **Queue** | scheduler.js | Process payments by due date | Enqueue: O(1), Dequeue: O(n) |
| **Priority Queue** | scheduler.js | Prioritize urgent payments | Enqueue: O(n log n), Dequeue: O(n) |
| **Hash Map** | categorize.js | Keyword → Category lookup | O(1) average |
| **String Matching** | categorize.js | Find keywords in text | O(m × n) |
| **Sorting** | payments.js, scheduler.js | Order by date/priority | O(n log n) |
| **Pagination** | payments.js | Efficient data loading | O(n) |

---

## 🔍 Find DSA by Use Case

### Need to process items in order?
→ **Queue (FIFO)** - `1_Queue.md`

### Need to prioritize certain items?
→ **Priority Queue** - `2_PriorityQueue.md`

### Need fast keyword lookup?
→ **Hash Map** - `3_HashMap_StringMatching.md`

### Need to find patterns in text?
→ **String Matching** - `3_HashMap_StringMatching.md`

### Need to sort data?
→ **Sorting Algorithms** - `README.md` (Section 4)

### Need to handle large datasets efficiently?
→ **Pagination** - `README.md` (Section 5)

---

## 💡 Key Code Locations

### Payment Scheduler (`src/services/scheduler.js`)
```javascript
// Lines 3-19: Queue implementation
class Queue { ... }

// Lines 21-39: Priority Queue implementation  
class PriorityQueue { ... }

// Lines 41-73: Payment Scheduler using both queues
class PaymentScheduler { ... }
```

### Auto-Categorization (`src/utils/categorize.js`)
```javascript
// Lines 1-21: Hash Map of keywords
const keywordToCategory = new Map([...]);

// Lines 23-30: String matching algorithm
export function autoCategorize(text) { ... }
```

### Payment Routes (`src/routes/payments.js`)
```javascript
// Lines 68-115: Dynamic query building + pagination
router.get('/', async (req, res) => { ... });

// Lines 99-107: Pagination logic
if (page && limit) {
  cursor.skip((p - 1) * l).limit(l)
}
```

---

## 📊 Complexity Cheat Sheet

### Time Complexities (Best → Worst)
- O(1) - Constant: Hash Map lookup, array access
- O(log n) - Logarithmic: Binary search, heap operations
- O(n) - Linear: Array traversal, queue operations
- O(n log n) - Log-linear: Efficient sorting (merge/quick/tim)
- O(n²) - Quadratic: Nested loops, bubble sort
- O(2ⁿ) - Exponential: Recursive algorithms (avoid!)

### Space Complexities
- O(1) - Constant: Fixed variables
- O(n) - Linear: Arrays/lists storing n items
- O(log n) - Logarithmic: Recursive call stacks

---

## 🚀 Performance Tips

### Queue Optimization
```javascript
// ❌ Current: O(n) dequeue
items.shift()

// ✅ Better: O(1) dequeue using object
// See 1_Queue.md for implementation
```

### Priority Queue Optimization
```javascript
// ❌ Current: O(n log n) enqueue
items.sort(...)

// ✅ Better: O(log n) using binary heap
// See 2_PriorityQueue.md for implementation
```

### String Matching Optimization
```javascript
// ✅ Current: Early exit on first match
if (lower.includes(keyword)) {
  return category;  // Stop immediately
}

// 💡 Further optimization: Use Trie for 100+ keywords
// See 3_HashMap_StringMatching.md
```

---

## 🎓 Interview Prep

### Common Questions by DSA

#### Queue
- Implement queue using stacks
- Reverse a queue
- Generate binary numbers from 1 to n

#### Priority Queue
- K largest/smallest elements
- Merge K sorted arrays
- Find median in data stream

#### Hash Map
- Two sum problem
- Group anagrams
- Longest substring without repeating characters

#### String Matching
- Implement strStr()
- Valid anagram
- Pattern matching (KMP, Boyer-Moore)

---

## 📖 Learning Path

### Beginner
1. Start with **Queue** - Simplest concept
2. Understand **Hash Map** - Most practical
3. Learn **Sorting** basics

### Intermediate
4. Master **Priority Queue**
5. Study **String Matching** algorithms
6. Practice **Pagination** patterns

### Advanced
7. Implement **Binary Heap** from scratch
8. Build **Trie** for prefix matching
9. Optimize all algorithms for production

---

## 🔗 External Resources

### Visualizations
- [VisuAlgo](https://visualgo.net/) - Visual algorithm learning
- [Algorithm Visualizer](https://algorithm-visualizer.org/) - Interactive demos

### Practice
- [LeetCode](https://leetcode.com/) - Coding problems
- [HackerRank](https://www.hackerrank.com/) - Challenges
- [GeeksforGeeks](https://www.geeksforgeeks.org/) - Tutorials

### Videos
- [Abdul Bari](https://www.youtube.com/c/AbdulBari) - Algorithm lectures
- [Tech Dose](https://www.youtube.com/c/TECHDOSE4u) - DSA explanations
- [NeetCode](https://www.youtube.com/c/NeetCode) - LeetCode solutions

---

## 🧪 Testing Your Understanding

### Can you answer these?

1. Why does PayTrackr use both a Queue AND a Priority Queue?
2. What would break if we removed the sort() in Priority Queue?
3. How would you handle 1 million payments efficiently?
4. What happens if two keywords match the same text?
5. How would you add fuzzy matching to categorization?

**Answers:** Check the detailed documentation files!

---

## 📝 Quick Examples

### Process Next Payment
```javascript
// From scheduler
const nextPayment = scheduler.next();
// Checks priority queue first, then FIFO queue
```

### Auto-Categorize Payment
```javascript
// From categorize.js
const category = autoCategorize("Staff salary payment");
// → "Payroll"
```

### Paginated Payments
```javascript
// API call
GET /payments?page=2&limit=10
// Returns payments 11-20
```

### Filter Payments
```javascript
// Dynamic query
GET /payments?status=pending&department=IT&priority=1
// Returns only matching payments
```

---

## 🎯 Key Takeaways

1. **Queue** - Use when order matters (FIFO)
2. **Priority Queue** - Use when some items need immediate attention
3. **Hash Map** - Use for fast key-value lookups
4. **String Matching** - Use for pattern/keyword detection
5. **Sorting** - Use to order data by criteria
6. **Pagination** - Use to handle large datasets efficiently

---

## 💼 Real-World Applications in PayTrackr

| Feature | DSA Used | Why? |
|---------|----------|------|
| Payment Scheduling | Queue + Priority Queue | Fair ordering with urgency support |
| Auto-Categorization | Hash Map + String Match | Fast, accurate classification |
| Payment List UI | Pagination + Sorting | Smooth UX with large datasets |
| Search Filters | Dynamic Query Building | Flexible, efficient filtering |
| Due Date Management | Sorting | Process oldest first |

---

## 🏆 Challenge Yourself

Try implementing these improvements:
1. ✅ Binary heap for Priority Queue
2. ✅ Circular array for Queue
3. ✅ Trie for keyword matching
4. ✅ LRU cache for categorization
5. ✅ Binary search for sorted data

---

Last Updated: 2025-10-06
PayTrackr Finance Management System
