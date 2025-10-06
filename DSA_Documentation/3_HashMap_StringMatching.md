# Hash Map & String Matching

## Overview
These two DSA concepts work together in PayTrackr's auto-categorization system:
1. **Hash Map** - Fast keyword-to-category lookup
2. **String Matching** - Find keywords in payment descriptions

## Part 1: Hash Map (Dictionary)

### Definition
A Hash Map (also called Dictionary, Map, or Hash Table) is a data structure that stores **key-value pairs** and provides fast lookup by key.

### Real-World Analogy
- **Phone Book**: Name (key) → Phone Number (value)
- **Dictionary**: Word (key) → Definition (value)
- **DNS**: Domain name (key) → IP Address (value)

### How It Works
```
Hash Function: key → hash code → array index

Example:
"salary" → hash(salary) → 42 → items[42] = "Payroll"

Lookup:
hash("salary") → 42 → items[42] → "Payroll"  ✓ Found!
```

### Implementation in PayTrackr

#### Code Location
`src/utils/categorize.js` (Lines 1-21)

#### Full Implementation
```javascript
const keywordToCategory = new Map([
  // Payroll keywords
  ['salary', 'Payroll'],
  ['payroll', 'Payroll'],
  ['wage', 'Payroll'],
  
  // Utilities keywords
  ['electricity', 'Utilities'],
  ['power', 'Utilities'],
  ['water', 'Utilities'],
  ['internet', 'Utilities'],
  
  // Other categories
  ['rent', 'Rent'],
  ['maintenance', 'Maintenance'],
  ['software', 'Software'],
  ['subscription', 'Software'],
  ['vendor', 'Vendors'],
  ['supplies', 'Operations'],
  
  // Marketing keywords
  ['marketing', 'Business Development'],
  ['ads', 'Business Development'],
  ['advertising', 'Business Development'],
  ['campaign', 'Business Development'],
  ['promotion', 'Business Development'],
]);
```

### Why Use Map Instead of Object?
```javascript
// ❌ Using Object
const categories = {
  'salary': 'Payroll',
  'electricity': 'Utilities'
};

// ✅ Using Map
const categories = new Map([
  ['salary', 'Payroll'],
  ['electricity', 'Utilities']
]);
```

**Benefits of Map:**
1. Keys can be any type (not just strings)
2. Better performance for frequent additions/deletions
3. Maintains insertion order
4. Has built-in size property
5. Easier iteration with `.entries()`

### Time & Space Complexity
| Operation | Average | Worst Case |
|-----------|---------|------------|
| Lookup    | O(1)    | O(n)       |
| Insert    | O(1)    | O(n)       |
| Delete    | O(1)    | O(n)       |
| **Space** | O(n)    | O(n)       |

**Note:** Worst case O(n) happens during hash collisions, but extremely rare with good hash functions.

---

## Part 2: String Matching

### Definition
String matching finds occurrences of a **pattern** (keyword) within a **text** (payment description).

### Algorithm Used
JavaScript's `String.includes()` internally uses:
- **Boyer-Moore** algorithm (most common)
- Or **KMP** (Knuth-Morris-Pratt)

Both are optimized substring search algorithms.

### Implementation in PayTrackr

#### Code Location
`src/utils/categorize.js` (Lines 23-30)

#### Full Implementation
```javascript
export function autoCategorize(text) {
  if (!text) return undefined;
  
  // Step 1: Normalize text (case-insensitive)
  const lower = String(text).toLowerCase();
  
  // Step 2: Iterate through keyword-category map
  for (const [keyword, category] of keywordToCategory.entries()) {
    // Step 3: Check if keyword exists in text
    if (lower.includes(keyword)) {
      return category;  // Return first match
    }
  }
  
  // Step 4: No match found
  return undefined;  // Will default to 'Uncategorized'
}
```

### Algorithm Flow
```
Input: "Staff salary payment for October 2025"

Step 1: Normalize
  → "staff salary payment for october 2025"

Step 2-3: Iterate and Match
  Check "salary" in text? → includes("salary") → YES! ✓
  Return "Payroll"

Done! (stops at first match)
```

### How It's Called
```javascript
// From src/routes/payments.js (Line 16)
const inferredCategory = 
  body.category || autoCategorize(`${body.description || ''} ${body.vendor || ''} ${body.notes || ''}`);
```

**Combines multiple fields for better matching:**
- Description: "Monthly"
- Vendor: "PayrollPro"
- Notes: "Employee salaries"
- Combined: "Monthly PayrollPro Employee salaries" → Matches "payroll" → "Payroll"

---

## Complete Example Workflow

### Scenario 1: Electricity Bill
```javascript
// Payment data received:
{
  description: "Monthly utility",
  vendor: "PowerGrid Company",
  notes: "Electricity and water charges"
}

// Step 1: Combine text fields
const text = "Monthly utility PowerGrid Company Electricity and water charges";

// Step 2: Normalize
const lower = "monthly utility powergrid company electricity and water charges";

// Step 3: Search keywords (in Map order)
// Check "salary" → NO
// Check "payroll" → NO
// Check "wage" → NO
// Check "electricity" → YES! ✓

// Step 4: Return category
return "Utilities";

// Result: Payment automatically categorized as "Utilities"
```

### Scenario 2: Software Subscription
```javascript
// Payment data:
{
  description: "Monthly payment",
  vendor: "Adobe Inc.",
  notes: "Creative Cloud subscription renewal"
}

// Combined text: "Monthly payment Adobe Inc. Creative Cloud subscription renewal"
// Normalized: "monthly payment adobe inc. creative cloud subscription renewal"

// Search:
// "salary" → NO
// "payroll" → NO
// ...
// "software" → NO
// "subscription" → YES! ✓

// Result: "Software"
```

### Scenario 3: No Match
```javascript
// Payment data:
{
  description: "Invoice #12345",
  vendor: "ABC Corp",
  notes: "Miscellaneous expense"
}

// Combined: "Invoice #12345 ABC Corp Miscellaneous expense"
// Normalized: "invoice #12345 abc corp miscellaneous expense"

// Search all keywords → ALL NO

// Result: undefined → Defaults to "Uncategorized"
```

---

## Time Complexity Analysis

### For autoCategorize()
```
Let:
- m = number of keywords in map (21 in PayTrackr)
- n = length of input text
- k = average keyword length

Time Complexity: O(m × n × k)

Breakdown:
1. toLowerCase(): O(n)
2. Loop through m keywords: O(m)
3. For each, includes() checks: O(n × k)
Total: O(n) + O(m × n × k) ≈ O(m × n × k)
```

### Real Numbers
```
Typical payment text: 50 characters (n=50)
Keywords in map: 21 (m=21)
Average keyword length: 8 characters (k=8)

Operations per categorization:
50 + (21 × 50 × 8) = 50 + 8,400 = 8,450 operations

For modern CPUs: ~0.001ms (negligible!)
```

---

## Optimization Strategies

### 1. Early Exit (Already Implemented ✓)
```javascript
// Current code exits on first match
if (lower.includes(keyword)) {
  return category;  // Stop searching!
}
```
**Benefit:** Average case much better than worst case

### 2. Trie Data Structure (Advanced)
```javascript
class TrieNode {
  constructor() {
    this.children = new Map();
    this.category = null;
  }
}

class CategoryTrie {
  constructor() {
    this.root = new TrieNode();
  }
  
  insert(keyword, category) {
    let node = this.root;
    for (const char of keyword) {
      if (!node.children.has(char)) {
        node.children.set(char, new TrieNode());
      }
      node = node.children.get(char);
    }
    node.category = category;
  }
  
  search(text) {
    const n = text.length;
    for (let i = 0; i < n; i++) {
      let node = this.root;
      for (let j = i; j < n; j++) {
        if (!node.children.has(text[j])) break;
        node = node.children.get(text[j]);
        if (node.category) return node.category;
      }
    }
    return undefined;
  }
}
```
**Time Complexity:** O(n²) in worst case, but typically O(n × k)
**Benefit:** More efficient for large keyword sets (100+)

### 3. Keyword Prioritization
```javascript
// Place more common keywords first
const keywordToCategory = new Map([
  ['payroll', 'Payroll'],       // Most common
  ['salary', 'Payroll'],        // Also common
  ['electricity', 'Utilities'],
  // ... less common keywords at end
]);
```
**Benefit:** Average case improves due to early exit

### 4. Caching (For Repeated Descriptions)
```javascript
const categoryCache = new Map();

export function autoCategorize(text) {
  if (!text) return undefined;
  
  // Check cache first
  if (categoryCache.has(text)) {
    return categoryCache.get(text);
  }
  
  // Do the search
  const lower = String(text).toLowerCase();
  for (const [keyword, category] of keywordToCategory.entries()) {
    if (lower.includes(keyword)) {
      categoryCache.set(text, category);  // Cache result
      return category;
    }
  }
  
  categoryCache.set(text, undefined);
  return undefined;
}
```
**Benefit:** O(1) for repeated descriptions

---

## Interview Questions

### Q1: Why use Hash Map for keyword lookup instead of an array?
**Answer:**
```javascript
// ❌ Array approach: O(n) search
const keywords = [
  {keyword: 'salary', category: 'Payroll'},
  {keyword: 'electricity', category: 'Utilities'}
];
// Must loop through all to find match

// ✅ Map approach: O(1) lookup
const map = new Map([
  ['salary', 'Payroll'],
  ['electricity', 'Utilities']
]);
// Direct access by key
```

### Q2: What happens if multiple keywords match?
**Answer:** The function returns the **first** matching category based on Map iteration order. In PayTrackr:
```javascript
// Text: "software subscription"
// Matches both "software" → "Software" and "subscription" → "Software"
// Returns "Software" (first match)

// To handle multiple matches:
function findAllCategories(text) {
  const categories = new Set();
  const lower = text.toLowerCase();
  for (const [keyword, category] of keywordToCategory.entries()) {
    if (lower.includes(keyword)) {
      categories.add(category);
    }
  }
  return Array.from(categories);
}
```

### Q3: How would you improve categorization accuracy?
**Answer:**
1. **Machine Learning**: Train ML model on historical data
2. **Fuzzy Matching**: Handle typos ("elctricity" → "electricity")
3. **Multi-word Phrases**: "health insurance" more specific than "insurance"
4. **Weighted Keywords**: Some keywords stronger indicators than others
5. **Context Analysis**: Consider vendor name more than description

### Q4: Difference between includes() and regex?
```javascript
// includes() - Simple substring
text.includes('salary')  // O(n×k)

// Regex - Pattern matching
/\bsalary\b/i.test(text)  // O(n×k) but with word boundaries
```
**Regex benefits:** Word boundaries, more complex patterns
**includes() benefits:** Faster, simpler for exact substring match

---

## Edge Cases to Handle

### 1. Null/Undefined Input
```javascript
// ❌ Will crash
String(undefined).toLowerCase();  // Error!

// ✅ Handled
if (!text) return undefined;
```

### 2. Empty String
```javascript
autoCategorize("");  // → undefined (correct)
```

### 3. Special Characters
```javascript
autoCategorize("$$$$ electricity $$$$");  // → "Utilities" ✓
```

### 4. Case Sensitivity
```javascript
autoCategorize("ELECTRICITY");  // → "Utilities" ✓ (normalized to lowercase)
```

### 5. Partial Word Matches
```javascript
// "salary" keyword will match:
"salary"        ✓
"salaries"      ✓
"salary-based"  ✓
"unsalary"      ✓ (might want to fix this!)

// Solution: Use word boundaries in regex
if (/\b${keyword}\b/i.test(text)) { ... }
```

---

## Real-World Applications

### 1. Auto-Tagging System
- Gmail: Auto-categorize emails
- Evernote: Auto-tag notes
- Spotify: Auto-playlist songs

### 2. Content Recommendation
- YouTube: Categorize videos
- Netflix: Genre classification
- Amazon: Product categorization

### 3. Fraud Detection
- Banking: Flag suspicious keywords
- Security: Detect threat patterns
- Compliance: Identify policy violations

---

## Practice Problems

1. Implement a spell checker using Hash Map
2. Find all anagrams of a word using Hash Map
3. Implement autocomplete using Trie
4. Pattern matching in DNA sequences
5. Build a simple search engine with keyword indexing

---

## Further Reading
- [Hash Table Visualization](https://visualgo.net/en/hashtable)
- [String Matching Algorithms](https://www.geeksforgeeks.org/string-matching-algorithms/)
- [Trie Data Structure](https://www.youtube.com/watch?v=AXjmTQ8LEoI)
- [LeetCode String Problems](https://leetcode.com/tag/string/)
