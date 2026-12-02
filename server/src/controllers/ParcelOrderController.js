import mongoose from 'mongoose';
import ParcelOrder from '../models/ParcelOrder.js';
import MenuItem from '../models/MenuItem.js';
import CustomError from '../utils/customError.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { emitEvent } from '../utils/socket.js';
import { assertBranchAccess, escapeRegex, parsePagination } from '../utils/helpers.js';

const VALID_PAYMENT_METHODS = ['cash', 'card', 'upi', 'cheque'];

// ============ CREATE PARCEL ORDER & IMMEDIATE BILLING ============
export const createParcelOrder = asyncHandler(async (req, res) => {
  const { items, customerName, customerPhone, paymentMethod, discount = 0, discountType = 'fixed' } = req.body;
  const { id: cashierId, branchId } = req.user;

  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new CustomError('Order items are required', 400);
  }

  if (!customerName?.trim()) {
    throw new CustomError('Customer name is required', 400);
  }

  if (!paymentMethod || !VALID_PAYMENT_METHODS.includes(paymentMethod)) {
    throw new CustomError(`Payment method must be one of: ${VALID_PAYMENT_METHODS.join(', ')}`, 400);
  }

  if (!['fixed', 'percentage'].includes(discountType)) {
    throw new CustomError("Discount type must be 'fixed' or 'percentage'", 400);
  }

  const numericDiscount = Number(discount) || 0;
  if (numericDiscount < 0 || (discountType === 'percentage' && numericDiscount > 100)) {
    throw new CustomError('Invalid discount value', 400);
  }

  const menuItemIds = [...new Set(items.map((item) => item.menuItem).filter(Boolean))];
  const menuItems = await MenuItem.find({ _id: { $in: menuItemIds } })
    .select('name price availability cookingTime')
    .lean();
  const menuItemsById = new Map(menuItems.map((item) => [item._id.toString(), item]));

  const validatedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const qty = Number(item.quantity);
    if (!item.menuItem || !Number.isInteger(qty) || qty <= 0) {
      throw new CustomError('Each item must have a valid menuItem and positive integer quantity', 400);
    }

    const menuItem = menuItemsById.get(item.menuItem.toString());
    if (!menuItem) {
      throw new CustomError(`Menu item not found: ${item.menuItem}`, 404);
    }

    if (!menuItem.availability) {
      throw new CustomError(`${menuItem.name} is currently unavailable`, 400);
    }

    subtotal += menuItem.price * qty;

    validatedItems.push({
      menuItem: item.menuItem,
      quantity: qty,
      notes: item.notes || '',
      status: 'placed',
      priceAtOrder: menuItem.price,
      statusHistory: [
        {
          status: 'placed',
          timestamp: new Date(),
          updatedBy: cashierId,
        },
      ],
    });
  }

  if (discountType === 'fixed' && numericDiscount > subtotal) {
    throw new CustomError('Discount cannot exceed subtotal', 400);
  }

  const orderNumber = `PCL-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const cookingTimes = validatedItems.map(
    (item) => menuItemsById.get(item.menuItem.toString())?.cookingTime || 15,
  );
  const maxCookingTime = Math.max(...cookingTimes);
  const estimatedReadyTime = new Date(Date.now() + maxCookingTime * 60000);

  const newOrder = new ParcelOrder({
    orderNumber,
    items: validatedItems,
    customerName: customerName.trim(),
    customerPhone: customerPhone?.trim() || '',
    discount: numericDiscount,
    discountType,
    orderStatus: 'placed',
    payment: {
      status: 'paid',
      method: paymentMethod,
      paidAt: new Date(),
    },
    cashierId,
    branchId,
    estimatedReadyTime,
  });

  newOrder.calculateTotals();
  newOrder.payment.amount = newOrder.totalAmount;
  await newOrder.save();

  const populatedOrder = await ParcelOrder.findById(newOrder._id)
    .populate('items.menuItem', 'name price cookingTime')
    .populate('cashierId', 'name')
    .lean();

  emitEvent('newOrder', populatedOrder);

  res.status(201).json({
    success: true,
    message: 'Parcel order created and paid successfully',
    order: populatedOrder,
  });
});

// ============ GET ALL PARCEL ORDERS ============
export const getAllParcelOrders = asyncHandler(async (req, res) => {
  const { branchId } = req.user;
  const { status, paymentStatus, searchTerm } = req.query;
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 100 });

  const filter = { branchId };
  if (status) {
    if (status === 'paid') {
      filter['payment.status'] = 'paid';
    } else if (status === 'served') {
      filter.orderStatus = 'completed';
    } else {
      filter.orderStatus = status;
    }
  }
  if (paymentStatus) filter['payment.status'] = paymentStatus;

  if (searchTerm) {
    const searchRegex = new RegExp(escapeRegex(searchTerm), 'i');
    filter.$or = [
      { orderNumber: searchRegex },
      { customerName: searchRegex },
    ];
  }

  const ordersQuery = ParcelOrder.find(filter)
    .populate('items.menuItem', 'name price')
    .populate('cashierId', 'name')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const statsQuery = ParcelOrder.aggregate([
    { $match: { branchId: new mongoose.Types.ObjectId(branchId) } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        placed: { $sum: { $cond: [{ $eq: ['$orderStatus', 'placed'] }, 1, 0] } },
        inKitchen: { $sum: { $cond: [{ $eq: ['$orderStatus', 'in-kitchen'] }, 1, 0] } },
        ready: { $sum: { $cond: [{ $eq: ['$orderStatus', 'ready'] }, 1, 0] } },
        served: { $sum: { $cond: [{ $eq: ['$orderStatus', 'completed'] }, 1, 0] } },
        paid: { $sum: { $cond: [{ $eq: ['$payment.status', 'paid'] }, 1, 0] } },
        todayOrders: { $sum: { $cond: [{ $gte: ['$createdAt', startOfToday] }, 1, 0] } },
        totalRevenue: { $sum: { $cond: [{ $eq: ['$payment.status', 'paid'] }, '$totalAmount', 0] } },
      },
    },
    { $project: { _id: 0 } },
  ]);

  const [orders, total, statsAggr] = await Promise.all([
    ordersQuery,
    ParcelOrder.countDocuments(filter),
    statsQuery,
  ]);

  const stats = statsAggr[0] || {
    total: 0,
    placed: 0,
    inKitchen: 0,
    ready: 0,
    served: 0,
    todayOrders: 0,
    paid: 0,
    totalRevenue: 0,
  };

  res.status(200).json({
    success: true,
    count: orders.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    orders,
    stats,
  });
});

// ============ DELETE PARCEL ORDER (PERMANENT) ============
export const deleteParcelOrder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { id: userId, role } = req.user;

  const order = await ParcelOrder.findById(id);
  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(order.branchId, req.user, 'Parcel order');

  if (role !== 'admin' && role !== 'super-admin') {
    throw new CustomError('Only admins can delete orders', 403);
  }

  const orderDetails = {
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    totalAmount: order.totalAmount,
    orderStatus: order.orderStatus,
    paymentStatus: order.payment?.status,
    deletedAt: new Date(),
    deletedBy: userId,
  };

  await ParcelOrder.findByIdAndDelete(id);

  emitEvent('orderDeleted', {
    orderId: id,
    orderNumber: order.orderNumber,
    orderType: 'parcel',
  });

  res.status(200).json({
    success: true,
    message: 'Parcel order deleted successfully',
    deletedOrder: orderDetails,
  });
});

// ============ GET ORDER BY ID ============
export const getParcelOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await ParcelOrder.findById(id)
    .populate('items.menuItem', 'name price cookingTime')
    .populate('cashierId', 'name email')
    .lean();

  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(order.branchId, req.user, 'Parcel order');

  res.status(200).json({
    success: true,
    order,
  });
});

// ============ KITCHEN: START PREPARING ITEMS ============
export const startPreparingItems = asyncHandler(async (req, res) => {
  const orderId = req.params.orderId || req.body.orderId;
  const { itemIds } = req.body;
  const { id: chefId } = req.user;

  if (!Array.isArray(itemIds) || itemIds.length === 0) {
    throw new CustomError('Item IDs array is required', 400);
  }

  const order = await ParcelOrder.findById(orderId);
  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(order.branchId, req.user, 'Parcel order');

  const itemsToUpdate = order.items.filter(
    (item) => itemIds.includes(item._id.toString()) && item.status === 'placed',
  );

  if (itemsToUpdate.length === 0) {
    throw new CustomError('No eligible items found', 404);
  }

  const now = new Date();
  itemsToUpdate.forEach((item) => {
    item.status = 'in-kitchen';
    item.kitchenStartTime = now;
    item.statusHistory.push({
      status: 'in-kitchen',
      timestamp: now,
      updatedBy: chefId,
    });
  });

  order.updateOrderStatus();
  await order.save();

  const updatedOrder = await ParcelOrder.findById(orderId)
    .populate('items.menuItem', 'name price cookingTime')
    .lean();

  emitEvent('orderUpdated', updatedOrder);

  res.status(200).json({
    success: true,
    message: `${itemsToUpdate.length} items marked as preparing`,
    order: updatedOrder,
  });
});

// ============ KITCHEN: MARK ITEMS READY ============
export const markItemsReady = asyncHandler(async (req, res) => {
  const orderId = req.params.orderId || req.body.orderId;
  const { itemIds } = req.body;
  const { id: chefId } = req.user;

  if (!Array.isArray(itemIds) || itemIds.length === 0) {
    throw new CustomError('Item IDs array is required', 400);
  }

  const order = await ParcelOrder.findById(orderId);
  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(order.branchId, req.user, 'Parcel order');

  const itemsToUpdate = order.items.filter(
    (item) => itemIds.includes(item._id.toString()) && item.status === 'in-kitchen',
  );

  if (itemsToUpdate.length === 0) {
    throw new CustomError('No eligible items found', 404);
  }

  const now = new Date();
  itemsToUpdate.forEach((item) => {
    item.status = 'ready';
    item.kitchenCompleteTime = now;
    item.statusHistory.push({
      status: 'ready',
      timestamp: now,
      updatedBy: chefId,
    });
  });

  order.updateOrderStatus();
  await order.save();

  const updatedOrder = await ParcelOrder.findById(orderId)
    .populate('items.menuItem', 'name price')
    .lean();

  emitEvent('orderUpdated', updatedOrder);

  res.status(200).json({
    success: true,
    message: `Order ${order.orderNumber} is ready for pickup`,
    order: updatedOrder,
  });
});

// ============ CASHIER: MARK AS COMPLETED (HANDED OVER) ============
export const markOrderCompleted = asyncHandler(async (req, res) => {
  const { orderId } = req.params;

  const order = await ParcelOrder.findById(orderId);
  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(order.branchId, req.user, 'Parcel order');

  const now = new Date();
  order.items.forEach((item) => {
    if (item.status === 'ready') {
      item.status = 'completed';
      item.statusHistory.push({
        status: 'completed',
        timestamp: now,
        updatedBy: req.user.id,
      });
    }
  });

  order.orderStatus = 'completed';
  await order.save();

  const updatedOrder = await ParcelOrder.findById(orderId)
    .populate('items.menuItem', 'name price')
    .lean();

  emitEvent('orderUpdated', updatedOrder);

  res.status(200).json({
    success: true,
    message: 'Order marked as completed and handed over to customer',
    order: updatedOrder,
  });
});

// ============ GET KITCHEN QUEUE (PARCEL ORDERS) ============
export const getParcelKitchenQueue = asyncHandler(async (req, res) => {
  const { branchId } = req.user;

  const orders = await ParcelOrder.find({
    branchId,
    'items.status': { $in: ['placed', 'in-kitchen'] },
  })
    .populate('items.menuItem', 'name cookingTime')
    .sort({ orderedAt: 1 })
    .lean();

  const queue = {
    placed: [],
    inKitchen: [],
  };

  orders.forEach((order) => {
    order.items.forEach((item) => {
      if (['placed', 'in-kitchen'].includes(item.status)) {
        const itemData = {
          itemId: item._id,
          orderId: order._id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          menuItem: item.menuItem,
          quantity: item.quantity,
          notes: item.notes,
          status: item.status,
          estimatedReadyTime: order.estimatedReadyTime,
        };

        if (item.status === 'placed') {
          queue.placed.push(itemData);
        } else {
          queue.inKitchen.push(itemData);
        }
      }
    });
  });

  res.status(200).json({
    success: true,
    stats: {
      placed: queue.placed.length,
      inKitchen: queue.inKitchen.length,
      total: queue.placed.length + queue.inKitchen.length,
    },
    queue,
  });
});

// ============ REFUND PARCEL ORDER ============
export const refundParcelOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { reason } = req.body;

  if (!reason?.trim()) throw new CustomError('Refund reason is required', 400);

  const order = await ParcelOrder.findById(orderId);
  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(order.branchId, req.user, 'Parcel order');

  if (order.payment.status !== 'paid') {
    throw new CustomError('Only paid orders can be refunded', 400);
  }

  order.payment.refund = {
    amount: order.payment.amount,
    reason: reason.trim(),
    processedAt: new Date(),
  };
  order.payment.status = 'refunded';
  order.orderStatus = 'cancelled';

  await order.save();
  emitEvent('orderUpdated', order);

  res.status(200).json({
    success: true,
    message: 'Order refunded successfully',
    refund: order.payment.refund,
  });
});

export const getParcelOrderStats = asyncHandler(async (req, res) => {
  const branchId = req.user.branchId;
  const match = branchId ? { branchId: new mongoose.Types.ObjectId(branchId) } : {};

  const result = await ParcelOrder.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        placed: { $sum: { $cond: [{ $eq: ['$orderStatus', 'placed'] }, 1, 0] } },
        inKitchen: { $sum: { $cond: [{ $eq: ['$orderStatus', 'in-kitchen'] }, 1, 0] } },
        ready: { $sum: { $cond: [{ $eq: ['$orderStatus', 'ready'] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$orderStatus', 'completed'] }, 1, 0] } },
        refunded: { $sum: { $cond: [{ $eq: ['$payment.status', 'refunded'] }, 1, 0] } },
        totalRevenue: {
          $sum: { $cond: [{ $eq: ['$payment.status', 'paid'] }, { $ifNull: ['$payment.amount', '$totalAmount'] }, 0] },
        },
      },
    },
    { $project: { _id: 0 } },
  ]);

  const stats = result[0] || {
    total: 0,
    placed: 0,
    inKitchen: 0,
    ready: 0,
    completed: 0,
    refunded: 0,
    totalRevenue: 0,
  };

  res.status(200).json({
    success: true,
    stats,
  });
});
