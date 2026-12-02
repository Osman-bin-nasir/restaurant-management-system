import mongoose from 'mongoose';
import ParcelOrder from '../models/ParcelOrder.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { parseValidDate } from '../utils/helpers.js';

export const getParcelRevenueSummary = asyncHandler(async (req, res) => {
  const { branchId } = req.user;
  const { startDate, endDate } = req.query;

  let dateFilter = {};
  const branchFilter = { branchId: new mongoose.Types.ObjectId(branchId) };

  if (startDate && endDate) {
    const start = parseValidDate(startDate, 'startDate');
    const end = parseValidDate(endDate, 'endDate');
    end.setHours(23, 59, 59, 999);
    dateFilter = { createdAt: { $gte: start, $lte: end } };
  }

  const revenueOverTime = await ParcelOrder.aggregate([
    { $match: { ...branchFilter, 'payment.status': 'paid', ...dateFilter } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        revenue: { $sum: { $ifNull: ['$payment.amount', '$totalAmount'] } },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.status(200).json({
    success: true,
    revenueOverTime,
  });
});
