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
    // New fields
    type: { type: String, enum: ['salary', 'vendor', 'utility', 'marketing'], default: 'vendor', index: true },
    isRecurring: { type: Boolean, default: false, index: true },
    recurrenceRule: { type: String }, // e.g., 'monthly', 'weekly'
    notes: { type: String },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  },
  { timestamps: true }
);

export const Payment = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);

export default Payment;


