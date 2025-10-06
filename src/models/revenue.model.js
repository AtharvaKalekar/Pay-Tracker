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

export const Revenue = mongoose.models.Revenue || mongoose.model('Revenue', RevenueSchema);

export default Revenue;
