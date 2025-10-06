import express from 'express';
import Payment from '../models/payment.model.js';
import Revenue from '../models/revenue.model.js';

const router = express.Router();

// GET /dashboard → aggregated insights
router.get('/', async (req, res) => {
  try {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const { from, to } = req.query || {};
    const range = {};
    if (from || to) {
      if (from) range.$gte = new Date(from);
      if (to) range.$lte = new Date(to);
    }

    const dateMatch = Object.keys(range).length ? { date: range } : {};

    const [byCategory, byDepartment, monthlyTrends, recurringSplit, topVendors, salaryTotal, revenueTotal] = await Promise.all([
      Payment.aggregate([
        { $match: { ...dateMatch } },
        { $group: { _id: '$category', total: { $sum: '$amount' } } },
        { $project: { _id: 0, category: '$_id', total: 1 } },
        { $sort: { total: -1 } },
      ]),
      Payment.aggregate([
        { $match: { ...dateMatch } },
        { $group: { _id: '$department', total: { $sum: '$amount' } } },
        { $project: { _id: 0, department: '$_id', total: 1 } },
        { $sort: { total: -1 } },
      ]),
      Payment.aggregate([
        { $match: { date: { $gte: threeMonthsAgo }, ...dateMatch } },
        {
          $group: {
            _id: { year: { $year: '$date' }, month: { $month: '$date' } },
            total: { $sum: '$amount' },
          },
        },
        {
          $project: {
            _id: 0,
            year: '$_id.year',
            month: '$_id.month',
            total: 1,
          },
        },
        { $sort: { year: 1, month: 1 } },
      ]),
      // Recurring vs one-time
      Payment.aggregate([
        { $match: { ...dateMatch } },
        { $group: { _id: { isRecurring: { $ifNull: ['$isRecurring', false] } }, total: { $sum: '$amount' } } },
        { $project: { _id: 0, isRecurring: '$_id.isRecurring', total: 1 } },
      ]),
      // Top vendors
      Payment.aggregate([
        { $match: { ...dateMatch } },
        { $group: { _id: '$vendor', total: { $sum: '$amount' } } },
        { $project: { _id: 0, vendor: '$_id', total: 1 } },
        { $sort: { total: -1 } },
        { $limit: 5 },
      ]),
      // Salary total
      Payment.aggregate([
        { $match: { type: 'salary', ...dateMatch } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
        { $project: { _id: 0, total: 1 } },
      ]),
      // Revenue total
      Revenue.aggregate([
        ...(Object.keys(range).length ? [{ $match: { date: range } }] : []),
        { $group: { _id: null, total: { $sum: '$amount' } } },
        { $project: { _id: 0, total: 1 } },
      ]),
    ]);

    res.json({
      byCategory,
      byDepartment,
      monthlyTrends,
      recurringSplit,
      topVendors,
      salaryVsRevenue: {
        salary: (salaryTotal?.[0]?.total) || 0,
        revenue: (revenueTotal?.[0]?.total) || 0,
      },
    });
  } catch (error) {
    console.error('Failed to build dashboard', error);
    res.status(500).json({ error: 'Failed to build dashboard' });
  }
});

export default router;


