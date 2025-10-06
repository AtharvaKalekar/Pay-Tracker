import mongoose from '../db.js';

const DepartmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    budget: { type: Number, required: true, min: 0 },
    totalSpent: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Department =
  mongoose.models.Department || mongoose.model('Department', DepartmentSchema);

export default Department;


