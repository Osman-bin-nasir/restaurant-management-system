import mongoose from 'mongoose';
import Expense from '../models/Expense.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import CustomError from '../utils/customError.js';
import { parsePagination, parseValidDate } from '../utils/helpers.js';

const ALLOWED_SORT_FIELDS = new Set(['date', 'amount', 'category', 'createdAt']);

// @desc    Get all expenses
// @route   GET /api/expenses
// @access  Private/Admin
export const getAllExpenses = asyncHandler(async (req, res) => {
  const { branchId } = req.user;
  const { sortBy = 'date', sortOrder = 'desc', category, startDate, endDate } = req.query;
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 100 });

  const safeSortBy = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : 'date';
  const safeSortOrder = sortOrder === 'asc' ? 1 : -1;

  const filter = { branchId: new mongoose.Types.ObjectId(branchId) };

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) {
      filter.date.$gte = parseValidDate(startDate, 'startDate');
    }
    if (endDate) {
      const end = parseValidDate(endDate, 'endDate');
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  const expensesQuery = Expense.find(filter)
    .sort({ [safeSortBy]: safeSortOrder })
    .skip(skip)
    .limit(limit)
    .populate('approvedBy', 'name')
    .lean();

  const [expenses, total] = await Promise.all([
    expensesQuery,
    Expense.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: expenses.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: expenses,
  });
});

// @desc    Create a new expense
// @route   POST /api/expenses
// @access  Private/Admin
export const createExpense = asyncHandler(async (req, res) => {
  const { category, amount, description, date } = req.body;
  const { branchId, id: userId } = req.user;

  const numericAmount = Number(amount);
  if (!category?.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0 || !date) {
    throw new CustomError('Please provide a valid category, positive amount, and date', 400);
  }

  const parsedDate = parseValidDate(date, 'date');

  const expense = await Expense.create({
    category: category.trim(),
    amount: numericAmount,
    description: description?.trim() || '',
    date: parsedDate,
    branchId,
    approvedBy: userId,
  });

  res.status(201).json({ success: true, data: expense });
});

// @desc    Get a single expense
// @route   GET /api/expenses/:id
// @access  Private/Admin
export const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id)
    .populate('approvedBy', 'name')
    .lean();

  if (!expense || expense.branchId.toString() !== req.user.branchId.toString()) {
    throw new CustomError(`Expense not found with id of ${req.params.id}`, 404);
  }

  res.status(200).json({ success: true, data: expense });
});

// @desc    Update an expense
// @route   PUT /api/expenses/:id
// @access  Private/Admin
export const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);

  if (!expense || expense.branchId.toString() !== req.user.branchId.toString()) {
    throw new CustomError(`Expense not found with id of ${req.params.id}`, 404);
  }

  // Whitelist mutable fields to prevent mass assignment of branchId / approvedBy
  const updates = {};
  if (req.body.category !== undefined) {
    if (!String(req.body.category).trim()) {
      throw new CustomError('Category cannot be empty', 400);
    }
    updates.category = String(req.body.category).trim();
  }
  if (req.body.amount !== undefined) {
    const numericAmount = Number(req.body.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new CustomError('Amount must be a positive number', 400);
    }
    updates.amount = numericAmount;
  }
  if (req.body.description !== undefined) {
    updates.description = String(req.body.description).trim();
  }
  if (req.body.date !== undefined) {
    updates.date = parseValidDate(req.body.date, 'date');
  }

  const updatedExpense = await Expense.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({ success: true, data: updatedExpense });
});

// @desc    Delete an expense
// @route   DELETE /api/expenses/:id
// @access  Private/Admin
export const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);

  if (!expense || expense.branchId.toString() !== req.user.branchId.toString()) {
    throw new CustomError(`Expense not found with id of ${req.params.id}`, 404);
  }

  await expense.deleteOne();

  res.status(200).json({ success: true, data: {} });
});
