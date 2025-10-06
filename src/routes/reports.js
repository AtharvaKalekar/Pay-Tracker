import express from 'express';
import Payment from '../models/payment.model.js';
import Department from '../models/department.model.js';

const router = express.Router();

// Helper: find latest period (year, month) that has any payments
async function getLatestPeriod() {
  const latest = await Payment.findOne({}).sort({ date: -1 }).select({ date: 1 }).lean();
  if (!latest?.date) return null;
  const d = new Date(latest.date);
  const y = d.getFullYear();
  const m = d.getMonth() + 1; // 1-12
  const startDate = new Date(y, m - 1, 1);
  const endDate = new Date(y, m, 0, 23, 59, 59);
  return { year: y, month: m, startDate, endDate };
}

// GET /reports/monthly-expense-summary
router.get('/monthly-expense-summary', async (req, res) => {
  try {
    const { year, month } = req.query;
    const selectedYear = parseInt(year) || new Date().getFullYear();
    const selectedMonth = parseInt(month) || new Date().getMonth() + 1;

    // Current month boundaries
    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);

    // Previous month for comparison
    const prevMonthStart = new Date(selectedYear, selectedMonth - 2, 1);
    const prevMonthEnd = new Date(selectedYear, selectedMonth - 1, 0, 23, 59, 59);

    // Current month data
    let [categoryBreakdown, currentTotal, previousTotal] = await Promise.all([
      // Category breakdown with detailed metrics
      Payment.aggregate([
        { $match: { date: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
            avgAmount: { $avg: '$amount' },
          },
        },
        { $sort: { total: -1 } },
        {
          $project: {
            _id: 0,
            category: '$_id',
            total: 1,
            count: 1,
            avgAmount: { $round: ['$avgAmount', 2] },
          },
        },
      ]),

      // Current month total
      Payment.aggregate([
        { $match: { date: { $gte: startDate, $lte: endDate } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),

      // Previous month total for comparison
      Payment.aggregate([
        { $match: { date: { $gte: prevMonthStart, $lte: prevMonthEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    let effectiveYear = selectedYear;
    let effectiveMonth = selectedMonth;
    let currentMonthTotal = currentTotal[0]?.total || 0;

    // Fallback to latest month with data when empty
    if ((categoryBreakdown.length === 0 || currentMonthTotal === 0)) {
      const latest = await getLatestPeriod();
      if (latest && (latest.year !== selectedYear || latest.month !== selectedMonth)) {
        effectiveYear = latest.year;
        effectiveMonth = latest.month;
        const latestPrevStart = new Date(latest.year, latest.month - 2, 1);
        const latestPrevEnd = new Date(latest.year, latest.month - 1, 0, 23, 59, 59);
        [categoryBreakdown, currentTotal, previousTotal] = await Promise.all([
          Payment.aggregate([
            { $match: { date: { $gte: latest.startDate, $lte: latest.endDate } } },
            { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 }, avgAmount: { $avg: '$amount' } } },
            { $sort: { total: -1 } },
            { $project: { _id: 0, category: '$_id', total: 1, count: 1, avgAmount: { $round: ['$avgAmount', 2] } } },
          ]),
          Payment.aggregate([
            { $match: { date: { $gte: latest.startDate, $lte: latest.endDate } } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ]),
          Payment.aggregate([
            { $match: { date: { $gte: latestPrevStart, $lte: latestPrevEnd } } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ]),
        ]);
        currentMonthTotal = currentTotal[0]?.total || 0;
      } else if (!latest) {
        // All-time fallback (no month found at all)
        [categoryBreakdown, currentTotal, previousTotal] = await Promise.all([
          Payment.aggregate([
            { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 }, avgAmount: { $avg: '$amount' } } },
            { $sort: { total: -1 } },
            { $project: { _id: 0, category: '$_id', total: 1, count: 1, avgAmount: { $round: ['$avgAmount', 2] } } },
          ]),
          Payment.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
          Promise.resolve([{ total: 0 }])
        ]);
        effectiveYear = 'all';
        effectiveMonth = 'time';
        currentMonthTotal = currentTotal[0]?.total || 0;
      }
    }

    const previousMonthTotal = previousTotal[0]?.total || 0;

    // Calculate month-over-month change
    const overallChange =
      previousMonthTotal > 0
        ? ((currentMonthTotal - previousMonthTotal) / previousMonthTotal) * 100
        : 0;

    // Generate insights for each category
    const insights = [];
    for (const cat of categoryBreakdown) {
      // Get previous month data for this category
      const prevCat = await Payment.aggregate([
        {
          $match: {
            category: cat.category,
            // compute previous month relative to effective period
            date: {
              $gte: new Date(effectiveYear, effectiveMonth - 2, 1),
              $lte: new Date(effectiveYear, effectiveMonth - 1, 0, 23, 59, 59),
            },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);

      const prevTotal = prevCat[0]?.total || 0;
      const change = prevTotal > 0 ? ((cat.total - prevTotal) / prevTotal) * 100 : 0;

      if (Math.abs(change) > 5) {
        // Only show significant changes
        insights.push({
          category: cat.category,
          change: Math.round(change * 10) / 10,
          direction: change > 0 ? 'increased' : 'decreased',
          message: `${cat.category} ${change > 0 ? 'increased' : 'decreased'} by ${Math.abs(Math.round(change))}% vs. last month`,
        });
      }
    }

    res.json({
      period: (effectiveYear === 'all') ? 'all-time' : `${effectiveYear}-${String(effectiveMonth).padStart(2, '0')}`,
      totalAmount: currentMonthTotal,
      categoryBreakdown,
      monthOverMonthChange: Math.round(overallChange * 10) / 10,
      insights,
    });
  } catch (error) {
    console.error('Failed to generate monthly expense summary', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// GET /reports/department-wise
router.get('/department-wise', async (req, res) => {
  try {
    const { year, month } = req.query;
    const selectedYear = parseInt(year) || new Date().getFullYear();
    const selectedMonth = parseInt(month) || new Date().getMonth() + 1;

    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);

    // Department expenses with transaction counts
    let departmentData = await Payment.aggregate([
      { $match: { date: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: '$department',
          totalExpense: { $sum: '$amount' },
          transactionCount: { $sum: 1 },
          avgTransaction: { $avg: '$amount' },
        },
      },
      { $sort: { totalExpense: -1 } },
      {
        $project: {
          _id: 0,
          department: '$_id',
          totalExpense: 1,
          transactionCount: 1,
          avgTransaction: { $round: ['$avgTransaction', 2] },
        },
      },
    ]);

    let effectiveYear = selectedYear;
    let effectiveMonth = selectedMonth;
    if (departmentData.length === 0) {
      const latest = await getLatestPeriod();
      if (latest && (latest.year !== selectedYear || latest.month !== selectedMonth)) {
        effectiveYear = latest.year;
        effectiveMonth = latest.month;
        departmentData = await Payment.aggregate([
          { $match: { date: { $gte: latest.startDate, $lte: latest.endDate } } },
          { $group: { _id: '$department', totalExpense: { $sum: '$amount' }, transactionCount: { $sum: 1 }, avgTransaction: { $avg: '$amount' } } },
          { $sort: { totalExpense: -1 } },
          { $project: { _id: 0, department: '$_id', totalExpense: 1, transactionCount: 1, avgTransaction: { $round: ['$avgTransaction', 2] } } },
        ]);
      } else if (!latest) {
        // All-time fallback
        departmentData = await Payment.aggregate([
          { $group: { _id: '$department', totalExpense: { $sum: '$amount' }, transactionCount: { $sum: 1 }, avgTransaction: { $avg: '$amount' } } },
          { $sort: { totalExpense: -1 } },
          { $project: { _id: 0, department: '$_id', totalExpense: 1, transactionCount: 1, avgTransaction: { $round: ['$avgTransaction', 2] } } },
        ]);
        effectiveYear = 'all';
        effectiveMonth = 'time';
      }
    }

    // Get department budgets
    const departments = await Department.find({}).lean();
    const budgetMap = {};
    departments.forEach((d) => {
      budgetMap[d.name] = d.budget;
    });

    // Calculate total for percentage
    const grandTotal = departmentData.reduce((sum, d) => sum + d.totalExpense, 0);

    // Enrich with budget and percentage
    const enrichedData = departmentData.map((d) => ({
      ...d,
      budget: budgetMap[d.department] || 0,
      percentOfTotal: grandTotal > 0 ? Math.round((d.totalExpense / grandTotal) * 100) : 0,
      budgetUtilization:
        budgetMap[d.department] > 0
          ? Math.round((d.totalExpense / budgetMap[d.department]) * 100)
          : 0,
    }));

    res.json({
      period: (effectiveYear === 'all') ? 'all-time' : `${effectiveYear}-${String(effectiveMonth).padStart(2, '0')}`,
      departments: enrichedData,
      grandTotal,
    });
  } catch (error) {
    console.error('Failed to generate department-wise report', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// GET /reports/vendor-payments
router.get('/vendor-payments', async (req, res) => {
  try {
    const { year, month } = req.query;
    const selectedYear = parseInt(year) || new Date().getFullYear();
    const selectedMonth = parseInt(month) || new Date().getMonth() + 1;

    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);

    // Vendor payment aggregation
    let vendorData = await Payment.aggregate([
      { $match: { date: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: '$vendor',
          totalPaid: { $sum: '$amount' },
          transactionCount: { $sum: 1 },
          recurringCount: {
            $sum: { $cond: [{ $eq: ['$isRecurring', true] }, 1, 0] },
          },
          pendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
        },
      },
      { $sort: { totalPaid: -1 } },
      {
        $project: {
          _id: 0,
          vendor: '$_id',
          totalPaid: 1,
          transactionCount: 1,
          recurringCount: 1,
          pendingCount: 1,
          hasRecurring: { $gt: ['$recurringCount', 0] },
          hasOverdue: { $gt: ['$pendingCount', 0] },
        },
      },
    ]);

    let effectiveYear = selectedYear;
    let effectiveMonth = selectedMonth;
    if (vendorData.length === 0) {
      const latest = await getLatestPeriod();
      if (latest && (latest.year !== selectedYear || latest.month !== selectedMonth)) {
        effectiveYear = latest.year;
        effectiveMonth = latest.month;
        vendorData = await Payment.aggregate([
          { $match: { date: { $gte: latest.startDate, $lte: latest.endDate } } },
          { $group: { _id: '$vendor', totalPaid: { $sum: '$amount' }, transactionCount: { $sum: 1 }, recurringCount: { $sum: { $cond: [{ $eq: ['$isRecurring', true] }, 1, 0] } }, pendingCount: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } },
          { $sort: { totalPaid: -1 } },
          { $project: { _id: 0, vendor: '$_id', totalPaid: 1, transactionCount: 1, recurringCount: 1, pendingCount: 1, hasRecurring: { $gt: ['$recurringCount', 0] }, hasOverdue: { $gt: ['$pendingCount', 0] } } },
        ]);
      } else if (!latest) {
        // All-time fallback
        vendorData = await Payment.aggregate([
          { $group: { _id: '$vendor', totalPaid: { $sum: '$amount' }, transactionCount: { $sum: 1 }, recurringCount: { $sum: { $cond: [{ $eq: ['$isRecurring', true] }, 1, 0] } }, pendingCount: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } },
          { $sort: { totalPaid: -1 } },
          { $project: { _id: 0, vendor: '$_id', totalPaid: 1, transactionCount: 1, recurringCount: 1, pendingCount: 1, hasRecurring: { $gt: ['$recurringCount', 0] }, hasOverdue: { $gt: ['$pendingCount', 0] } } },
        ]);
        effectiveYear = 'all';
        effectiveMonth = 'time';
      }
    }

    // Calculate cumulative percentage for Pareto analysis
    const totalExpense = vendorData.reduce((sum, v) => sum + v.totalPaid, 0);
    let cumulative = 0;
    const paretoData = vendorData.map((v) => {
      cumulative += v.totalPaid;
      return {
        ...v,
        percentOfTotal: totalExpense > 0 ? Math.round((v.totalPaid / totalExpense) * 100) : 0,
        cumulativePercent: totalExpense > 0 ? Math.round((cumulative / totalExpense) * 100) : 0,
      };
    });

    // Top 5 vendors
    const top5 = paretoData.slice(0, 5);

    // Pareto insight: Top 20% vendors accounting for what % of expense
    const top20PercentCount = Math.ceil(paretoData.length * 0.2);
    const top20PercentVendors = paretoData.slice(0, top20PercentCount);
    const top20PercentExpense = top20PercentVendors.reduce((sum, v) => sum + v.totalPaid, 0);
    const paretoRatio =
      totalExpense > 0 ? Math.round((top20PercentExpense / totalExpense) * 100) : 0;

    res.json({
      period: (effectiveYear === 'all') ? 'all-time' : `${effectiveYear}-${String(effectiveMonth).padStart(2, '0')}`,
      vendors: paretoData,
      top5,
      totalExpense,
      paretoInsight: {
        topVendorCount: top20PercentCount,
        topVendorExpense: top20PercentExpense,
        topVendorPercent: paretoRatio,
        message: `Top ${top20PercentCount} vendors (${Math.round((top20PercentCount / paretoData.length) * 100)}%) account for ${paretoRatio}% of total expense`,
      },
    });
  } catch (error) {
    console.error('Failed to generate vendor payment report', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// GET /reports/recurring-vs-onetime
router.get('/recurring-vs-onetime', async (req, res) => {
  try {
    const { year, month } = req.query;
    const selectedYear = parseInt(year) || new Date().getFullYear();
    const selectedMonth = parseInt(month) || new Date().getMonth() + 1;

    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);

    // Current month split
    let currentSplit = await Payment.aggregate([
      { $match: { date: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: { $ifNull: ['$isRecurring', false] },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          isRecurring: '$_id',
          total: 1,
          count: 1,
        },
      },
    ]);

    // Historical trend (last 6 months)
    const sixMonthsAgo = new Date(selectedYear, selectedMonth - 7, 1);
    let historicalData = await Payment.aggregate([
      { $match: { date: { $gte: sixMonthsAgo, $lte: endDate } } },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            isRecurring: { $ifNull: ['$isRecurring', false] },
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          isRecurring: '$_id.isRecurring',
          total: 1,
        },
      },
    ]);

    let effectiveYear = selectedYear;
    let effectiveMonth = selectedMonth;
    const totalsZero = (arr)=> (arr || []).reduce((s, x) => s + (x.total || 0), 0) === 0;
    if ((currentSplit.length === 0 || totalsZero(currentSplit)) && historicalData.length === 0) {
      const latest = await getLatestPeriod();
      if (latest && (latest.year !== selectedYear || latest.month !== selectedMonth)) {
        effectiveYear = latest.year;
        effectiveMonth = latest.month;
        currentSplit = await Payment.aggregate([
          { $match: { date: { $gte: latest.startDate, $lte: latest.endDate } } },
          { $group: { _id: { $ifNull: ['$isRecurring', false] }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
          { $project: { _id: 0, isRecurring: '$_id', total: 1, count: 1 } },
        ]);
        const sixMonthsAgoLatest = new Date(latest.year, latest.month - 7, 1);
        historicalData = await Payment.aggregate([
          { $match: { date: { $gte: sixMonthsAgoLatest, $lte: latest.endDate } } },
          { $group: { _id: { year: { $year: '$date' }, month: { $month: '$date' }, isRecurring: { $ifNull: ['$isRecurring', false] } }, total: { $sum: '$amount' } } },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
          { $project: { _id: 0, year: '$_id.year', month: '$_id.month', isRecurring: '$_id.isRecurring', total: 1 } },
        ]);
      } else if (!latest) {
        // All-time fallback
        currentSplit = await Payment.aggregate([
          { $group: { _id: { $ifNull: ['$isRecurring', false] }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
          { $project: { _id: 0, isRecurring: '$_id', total: 1, count: 1 } },
        ]);
        const bounds = await Payment.aggregate([
          { $group: { _id: null, minDate: { $min: '$date' }, maxDate: { $max: '$date' } } }
        ]);
        const maxDate = bounds[0]?.maxDate ? new Date(bounds[0].maxDate) : new Date();
        const sixBack = new Date(maxDate.getFullYear(), maxDate.getMonth() - 5, 1);
        historicalData = await Payment.aggregate([
          { $match: { date: { $gte: sixBack, $lte: maxDate } } },
          { $group: { _id: { year: { $year: '$date' }, month: { $month: '$date' }, isRecurring: { $ifNull: ['$isRecurring', false] } }, total: { $sum: '$amount' } } },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
          { $project: { _id: 0, year: '$_id.year', month: '$_id.month', isRecurring: '$_id.isRecurring', total: 1 } },
        ]);
        effectiveYear = 'all';
        effectiveMonth = 'time';
      }
    }

    const recurringData = currentSplit.find((s) => s.isRecurring === true) || {
      total: 0,
      count: 0,
    };
    const oneTimeData = currentSplit.find((s) => s.isRecurring === false) || {
      total: 0,
      count: 0,
    };
    const totalExpense = recurringData.total + oneTimeData.total;
    const recurringPercent =
      totalExpense > 0 ? Math.round((recurringData.total / totalExpense) * 100) : 0;

    // Calculate stability (coefficient of variation for recurring costs over 6 months)
    const recurringHistory = historicalData
      .filter((d) => d.isRecurring)
      .map((d) => d.total);
    const avgRecurring =
      recurringHistory.reduce((a, b) => a + b, 0) / (recurringHistory.length || 1);
    const stdDev = Math.sqrt(
      recurringHistory.reduce((sq, n) => sq + Math.pow(n - avgRecurring, 2), 0) /
        (recurringHistory.length || 1)
    );
    const coefficientOfVariation = avgRecurring > 0 ? (stdDev / avgRecurring) * 100 : 0;
    const stabilityRating =
      coefficientOfVariation < 10 ? 'Very Stable' : coefficientOfVariation < 20 ? 'Stable' : 'Variable';

    res.json({
      period: (effectiveYear === 'all') ? 'all-time' : `${effectiveYear}-${String(effectiveMonth).padStart(2, '0')}`,
      currentMonth: {
        recurring: recurringData,
        oneTime: oneTimeData,
        totalExpense,
        recurringPercent,
      },
      historical: historicalData,
      insight: {
        recurringPercent,
        stabilityRating,
        coefficientOfVariation: Math.round(coefficientOfVariation),
        message: `Recurring costs represent ${recurringPercent}% of total monthly expense. Stability: ${stabilityRating}`,
      },
    });
  } catch (error) {
    console.error('Failed to generate recurring vs one-time report', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// GET /reports/pending-overdue
router.get('/pending-overdue', async (req, res) => {
  try {
    const { priority, vendor, sortBy } = req.query;
    const now = new Date();

    // Build match query
    const matchQuery = { status: 'pending' };
    if (priority) matchQuery.priority = parseInt(priority);
    if (vendor) matchQuery.vendor = vendor;

    // Get pending payments
    let query = Payment.find(matchQuery).lean();

    // Sort
    if (sortBy === 'dueDate') {
      query = query.sort({ date: 1 });
    } else if (sortBy === 'priority') {
      query = query.sort({ priority: 1, date: 1 });
    } else if (sortBy === 'amount') {
      query = query.sort({ amount: -1 });
    } else {
      query = query.sort({ date: 1 }); // Default: earliest first
    }

    const pendingPayments = await query;

    // Classify as overdue or upcoming
    const overdue = [];
    const upcoming = [];

    pendingPayments.forEach((p) => {
      const dueDate = new Date(p.date);
      const daysUntilDue = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));

      const enriched = {
        ...p,
        daysUntilDue,
        isOverdue: daysUntilDue < 0,
        urgency:
          daysUntilDue < 0
            ? 'Overdue'
            : daysUntilDue <= 3
            ? 'Critical'
            : daysUntilDue <= 7
            ? 'Urgent'
            : 'Normal',
      };

      if (daysUntilDue < 0) {
        overdue.push(enriched);
      } else {
        upcoming.push(enriched);
      }
    });

    // Summary stats
    const totalPending = pendingPayments.length;
    const totalOverdue = overdue.length;
    const totalAmount = pendingPayments.reduce((sum, p) => sum + p.amount, 0);
    const overdueAmount = overdue.reduce((sum, p) => sum + p.amount, 0);

    // Get unique vendors for filter
    const uniqueVendors = [...new Set(pendingPayments.map((p) => p.vendor))].sort();

    res.json({
      summary: {
        totalPending,
        totalOverdue,
        totalAmount,
        overdueAmount,
      },
      overdue,
      upcoming,
      filters: {
        vendors: uniqueVendors,
      },
    });
  } catch (error) {
    console.error('Failed to generate pending/overdue report', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// POST /reports/mark-paid/:id
router.post('/mark-paid/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Check role authorization
    const role = req.user?.role || 'employee';
    if (role !== 'manager') {
      return res.status(403).json({ error: 'Only managers can mark payments as paid' });
    }

    const payment = await Payment.findByIdAndUpdate(
      id,
      { status: 'processed' },
      { new: true }
    );

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json({ success: true, payment });
  } catch (error) {
    console.error('Failed to mark payment as paid', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
});

export default router;
