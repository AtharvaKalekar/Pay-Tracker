# Schema Design & Architecture

## 📋 Table of Contents
1. [MongoDB Schema Design](#mongodb-schema-design)
2. [Embedding vs Referencing](#embedding-vs-referencing)
3. [Index Strategy](#index-strategy)
4. [Firebase Architecture](#firebase-architecture)
5. [Authentication Rules](#authentication-rules)

---

## MongoDB Schema Design

### Collections Overview

```
PayTrackr Database (finance)
├── payments (primary collection)      ~1,000+ documents
├── departments                         ~10 documents
├── vendors                             ~50 documents
└── revenues                            ~100 documents
```

### 1. Payment Schema (Core Collection)

**File:** `src/models/payment.model.js`

```javascript
const PaymentSchema = new mongoose.Schema({
  // Unique Identifier
  paymentId: { 
    type: String, 
    required: true, 
    unique: true,
    index: true           // ← Index for fast lookup
  },
  
  // Core Financial Fields
  amount: { 
    type: Number, 
    required: true, 
    min: 0                // ← Validation: no negative amounts
  },
  date: { 
    type: Date, 
    required: true 
  },
  category: { 
    type: String, 
    required: true        // ← Auto-categorized
  },
  department: { 
    type: String, 
    required: true 
  },
  vendor: { 
    type: String, 
    required: true 
  },
  
  // Workflow Fields
  priority: { 
    type: Number, 
    enum: [1, 2, 3],      // ← Only valid values
    default: 3 
  },
  status: { 
    type: String, 
    enum: ['pending', 'processed'],
    default: 'pending' 
  },
  
  // Classification
  type: { 
    type: String, 
    enum: ['salary', 'vendor', 'utility', 'marketing'],
    default: 'vendor',
    index: true           // ← Index for filtering
  },
  
  // Recurrence
  isRecurring: { 
    type: Boolean, 
    default: false,
    index: true           // ← Index for recurring queries
  },
  recurrenceRule: { 
    type: String          // 'monthly', 'weekly', etc.
  },
  
  // Additional Info
  notes: { type: String },
  
  // References (FK pattern)
  vendorId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Vendor'         // ← Reference, not embedded
  },
  departmentId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Department' 
  }
}, { 
  timestamps: true        // ← Auto createdAt/updatedAt
});
```

**Design Decisions:**

1. **paymentId as String** (not ObjectId)
   - Business-friendly: "PAY-2025-001"
   - Easier debugging
   - Can encode meaning (year, sequence)

2. **Status Enum** (not free-form string)
   - Prevents typos
   - Database-level validation
   - Clear state machine

3. **Embedded Recurrence** (not separate collection)
   - Only 2 fields
   - Always queried together
   - No need for join

4. **References for vendor/department** (not embedded)
   - Reduces duplication
   - Easier updates (change vendor name once)
   - Population on-demand

### 2. Department Schema

**File:** `src/models/department.model.js`

```javascript
const DepartmentSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    unique: true          // ← Unique constraint
  },
  budget: { 
    type: Number, 
    required: true, 
    min: 0 
  },
  totalSpent: { 
    type: Number, 
    default: 0            // ← Aggregated value
  }
}, { timestamps: true });
```

**Design Pattern: Denormalization for Performance**

```javascript
// Option A: Calculate on every query (slow)
const spent = await Payment.aggregate([
  { $match: { department: 'IT' } },
  { $group: { _id: null, total: { $sum: '$amount' } } }
]);

// Option B: Store pre-computed value (fast)
department.totalSpent = spent;
await department.save();

// Trade-off: Slight data staleness for massive performance gain
```

### 3. Vendor Schema

```javascript
const VendorSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    unique: true 
  },
  type: { type: String },      // 'supplier', 'software', etc.
  totalPaid: { 
    type: Number, 
    default: 0                 // ← Denormalized aggregate
  }
}, { timestamps: true });
```

### 4. Revenue Schema

```javascript
const RevenueSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  amount: { type: Number, required: true, min: 0 },
  source: { type: String },    // 'Sales', 'Services', etc.
  notes: { type: String }
}, { timestamps: true });
```

**Simple Schema:** Revenue doesn't need complex relationships.

---

## Embedding vs Referencing

### Decision Framework

```
Embed when:
✅ Data is small (< 100 KB)
✅ Data doesn't change often
✅ Always queried together
✅ 1:few relationship

Reference when:
✅ Data is large
✅ Data changes frequently
✅ Queried independently
✅ Many:many relationship
✅ Need to update in one place
```

### PayTrackr Decisions

#### ❌ NOT Embedding Vendor in Payment

**Why NOT:**
```javascript
// If embedded:
{
  payment: {
    vendor: {
      name: "PowerGrid",
      type: "utility",
      contact: "123-456"
    }
  }
}

Problems:
1. Vendor name change = update 1000+ payments ❌
2. Large document size (100 payments = 100 copies) ❌
3. Inconsistent data if missed updates ❌
```

**Current Approach (Reference):**
```javascript
// Payment stores reference
{
  vendor: "PowerGrid",        // String for display
  vendorId: ObjectId("...")   // Reference for relations
}

// Vendor stored once
Vendor: { _id: ObjectId("..."), name: "PowerGrid", ... }

Benefits:
✅ Update once, reflected everywhere
✅ Smaller payment documents
✅ Consistent data
```

#### ✅ Embedding Recurrence in Payment

**Why YES:**
```javascript
{
  payment: {
    isRecurring: true,
    recurrenceRule: "monthly"
  }
}

Benefits:
✅ Only 2 fields
✅ Never queried separately
✅ No extra collection needed
✅ Atomic updates with payment
```

#### ✅ Embedding Audit Trail (Future)

```javascript
// Good candidate for embedding
{
  payment: {
    ...fields,
    audit: {
      createdBy: "user123",
      createdAt: ISODate("..."),
      approvedBy: "manager456",
      approvedAt: ISODate("..."),
      history: [
        { action: "created", by: "user123", at: ISODate("...") },
        { action: "approved", by: "manager456", at: ISODate("...") }
      ]
    }
  }
}

Reasoning:
- Audit always tied to payment
- Grows slowly (few actions per payment)
- Never queried independently
```

---

## Index Strategy

### Why Indexes Matter

```
Without Index:
Query: db.payments.find({ status: 'pending' })
→ Collection scan: Check ALL 10,000 documents
→ Time: 500ms ❌

With Index:
Query: db.payments.find({ status: 'pending' })
→ Index lookup: Check only indexed values
→ Time: 5ms ✅

100x faster!
```

### PayTrackr Indexes

#### 1. Unique Index on paymentId
```javascript
paymentId: { type: String, unique: true, index: true }

// Ensures:
✅ No duplicate payment IDs
✅ Fast lookup by ID
✅ Enforced at database level
```

#### 2. Compound Index for Common Queries
```javascript
// In practice, would add:
PaymentSchema.index({ status: 1, date: -1 });

// Optimizes query:
Payment.find({ status: 'pending' }).sort({ date: -1 });

// Index scan: Status → Sort by date
// Both operations use index!
```

#### 3. Type Index
```javascript
type: { type: String, index: true }

// For queries like:
Payment.find({ type: 'salary' });
// Fast lookup of all salary payments
```

#### 4. Recurring Payments Index
```javascript
isRecurring: { type: Boolean, index: true }

// For scheduler queries:
Payment.find({ isRecurring: true, nextDueDate: { $lte: today } });
```

#### 5. Partial Index (Advanced)
```javascript
// Only index documents that need it
PaymentSchema.index(
  { nextDueDate: 1 },
  { 
    partialFilterExpression: { 
      isRecurring: true,
      status: 'pending'
    }
  }
);

// Benefits:
✅ Smaller index (only recurring pending payments)
✅ Faster queries for scheduler
✅ Less storage
```

### Index Analysis

```javascript
// Check query performance
Payment.find({ status: 'pending' }).explain('executionStats');

// Results:
{
  executionStats: {
    executionTimeMillis: 5,      // ✅ Fast!
    totalDocsExamined: 150,      // ✅ Only scanned matching docs
    totalKeysExamined: 150,      // ✅ Used index
    executionStages: {
      stage: 'IXSCAN'            // ✅ Index scan (not COLLSCAN)
    }
  }
}
```

### Index Trade-offs

**Benefits:**
- ✅ Faster queries (10-100x)
- ✅ Enforced uniqueness
- ✅ Sorted results without sort operation

**Costs:**
- ⚠️ Slower writes (update index)
- ⚠️ More storage (index data)
- ⚠️ Memory usage (index in RAM)

**PayTrackr Balance:**
- Read-heavy workload (90% reads, 10% writes)
- Indexes worth the cost!

---

## Firebase Architecture

### Firestore Collections

#### 1. Users Collection

```javascript
// Firestore: users/{uid}
{
  uid: "firebase-user-id-123",
  email: "john@company.com",
  displayName: "John Doe",
  role: "manager",              // ← Used for authorization
  department: "Finance",
  phone: "+91 1234567890",
  photoURL: null,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

**Why Firestore (not MongoDB)?**
1. ✅ Integrated with Firebase Auth (same UID)
2. ✅ Real-time updates for profile changes
3. ✅ Offline access to user profile
4. ✅ Security rules at database level

#### 2. Payments Collection (Real-time Sync)

```javascript
// Firestore: payments/{paymentId}
{
  paymentId: "PAY-2025-001",
  amount: 50000,
  category: "Utilities",
  department: "Operations",
  vendor: "PowerGrid",
  status: "pending",
  priority: 2,
  updatedAt: Timestamp         // ← For realtime sync
}

// Synced from MongoDB on changes
// Subset of fields (only UI-needed data)
```

**Sync Strategy:**

```javascript
// Backend: After MongoDB update
await Payment.create(data);     // MongoDB (source of truth)

// Publish to Firestore for realtime
await firestore.collection('payments')
  .doc(data.paymentId)
  .set({
    ...data,              // Subset of fields
    updatedAt: new Date()
  });

// Frontend: Listen for changes
onSnapshot(collection(firestore, 'payments'), (snapshot) => {
  snapshot.docChanges().forEach(change => {
    if (change.type === 'added') renderNewPayment(change.doc.data());
    if (change.type === 'modified') updatePayment(change.doc.data());
  });
});
```

### Data Flow

```
User Action (Frontend)
         ↓
   REST API Call
         ↓
Backend (Express + Auth)
         ↓
    MongoDB Write        ← Source of Truth
         ↓
  Firestore Publish      ← Real-time Layer
         ↓
  Frontend Listener      ← UI Update
```

---

## Authentication Rules

### Firebase Security Rules

**File:** `firestore.rules` (would be added)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function isOwner(userId) {
      return request.auth.uid == userId;
    }
    
    function isManager() {
      return isAuthenticated() && 
             get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'manager';
    }
    
    // Users collection
    match /users/{userId} {
      // Users can read own profile
      allow read: if isAuthenticated() && isOwner(userId);
      
      // Users can update own profile (except role)
      allow update: if isAuthenticated() && 
                       isOwner(userId) && 
                       request.resource.data.role == resource.data.role;
      
      // Only backend can create users
      allow create: if false;
      
      // No one can delete
      allow delete: if false;
    }
    
    // Payments collection
    match /payments/{paymentId} {
      // Authenticated users can read
      allow read: if isAuthenticated();
      
      // Only backend can write (via Admin SDK)
      allow write: if false;
    }
  }
}
```

### Backend Authorization (Express Middleware)

**File:** `src/auth/firebaseAdmin.js`

```javascript
export function requireAuth(req, res, next) {
  // 1. Extract token
  const token = req.headers.authorization?.slice(7);  // Remove 'Bearer '
  
  // 2. Verify token
  admin.auth().verifyIdToken(token)
    .then(decoded => {
      req.user = decoded;     // { uid, email, ... }
      
      // 3. Fetch role from Firestore
      return admin.firestore()
        .collection('users')
        .doc(decoded.uid)
        .get();
    })
    .then(snap => {
      // 4. Attach role
      req.user.role = snap.data()?.role || 'employee';
      next();
    })
    .catch(err => {
      res.status(401).json({ error: 'Invalid token' });
    });
}
```

### Role-Based Access Control (RBAC)

```javascript
// In routes/payments.js
router.put('/:id', requireAuth, async (req, res) => {
  const { status } = req.body;
  
  // Only managers can approve
  if (status === 'processed' && req.user.role !== 'manager') {
    return res.status(403).json({ 
      error: 'Only managers can approve payments' 
    });
  }
  
  // Proceed with update
  const updated = await Payment.findByIdAndUpdate(id, { status });
  res.json(updated);
});
```

### Security Layers

```
Frontend
  ↓ ID Token (JWT)
Backend Middleware (requireAuth)
  ↓ Verify Token
  ↓ Fetch Role
  ↓ Check Permissions
Route Handler
  ↓ Business Logic
MongoDB
  ↓ Validate Schema
Success Response
```

**Multi-layer Security:**
1. ✅ Firebase token validation
2. ✅ Role-based authorization
3. ✅ Firestore security rules
4. ✅ MongoDB schema validation
5. ✅ HTTPS encryption

---

## Summary: Schema Best Practices

### ✅ What PayTrackr Does Right

1. **Clear Schema Design**
   - Well-defined models
   - Appropriate field types
   - Validation at schema level

2. **Smart Embedding/Referencing**
   - Embed small, immutable data
   - Reference large, mutable data

3. **Strategic Indexing**
   - Index frequently queried fields
   - Compound indexes for common patterns

4. **Hybrid Database Approach**
   - MongoDB for data persistence
   - Firebase for auth + realtime

5. **Security-First**
   - Token-based auth
   - Role-based access
   - Multiple validation layers

### 🎯 Areas for Enhancement

1. **Add More Indexes**
```javascript
// Composite for dashboard queries
PaymentSchema.index({ department: 1, status: 1, date: -1 });

// Text index for search
PaymentSchema.index({ notes: 'text', vendor: 'text' });
```

2. **Add Schema Versioning**
```javascript
{
  schemaVersion: 1,
  ...fields
}
// For future migrations
```

3. **Add Soft Deletes**
```javascript
{
  deleted: false,
  deletedAt: null
}
// Keep audit trail
```

4. **Add Data Validation**
```javascript
// Custom validators
amount: {
  type: Number,
  validate: {
    validator: (v) => v > 0 && v < 10000000,
    message: 'Amount must be between 0 and 10M'
  }
}
```

---

Last Updated: 2025-10-06
