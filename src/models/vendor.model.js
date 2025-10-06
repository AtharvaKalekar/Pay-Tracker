import mongoose from '../db.js';

const VendorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    type: { type: String },
    totalPaid: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Vendor = mongoose.models.Vendor || mongoose.model('Vendor', VendorSchema);

export default Vendor;


