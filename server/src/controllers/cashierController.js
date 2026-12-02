import { emitEvent } from "../utils/socket.js";
import Order from "../models/Order.js";
import Table from "../models/Table.js";
import CustomError from "../utils/customError.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { assertBranchAccess, calculateSplitAmounts } from "../utils/helpers.js";

const ALLOWED_BILL_SORT_FIELDS = new Set(["createdAt", "totalAmount", "orderNumber"]);

// ====================== PROCESS PAYMENT (ENHANCED) ======================
export const processPayment = asyncHandler(async (req, res) => {
  const { orderId, paymentMethod, discount = 0, notes } = req.body;
  const { id: cashierId } = req.user;

  if (!orderId || !paymentMethod) {
    throw new CustomError("Order ID and payment method are required", 400);
  }

  const validPaymentMethods = ["cash", "card", "upi", "cheque"];
  if (!validPaymentMethods.includes(paymentMethod)) {
    throw new CustomError(`Payment method must be one of: ${validPaymentMethods.join(", ")}`, 400);
  }

  const order = await Order.findById(orderId).populate('tableId');
  if (!order) throw new CustomError("Order not found", 404);
  assertBranchAccess(order.branchId, req.user, "Order");

  if (order.status === "paid") {
    throw new CustomError("Order already paid", 400);
  }

  if (order.status !== "served") {
    throw new CustomError("Order must be fully served before processing payment.", 400);
  }

  // Validate discount
  if (discount < 0 || discount > order.totalAmount) {
    throw new CustomError("Invalid discount amount", 400);
  }

  const finalAmount = order.totalAmount - discount;

  // Update order payment details
  order.cashierId = cashierId;
  order.payment = {
    method: paymentMethod,
    amount: finalAmount,
    originalAmount: order.totalAmount,
    discount: discount,
    status: "paid", // ✅ Mark payment as paid for both types
    paidAt: new Date(),
    notes: notes || ""
  };

  // ✅ KEY FIX: For parcel orders, keep status as 'pending' or current status
  // so it shows in kitchen, but mark payment as paid
  if(order.type === "dine-in") {
    order.status = "paid";
  } 
  // For parcel orders, don't change the main status to "paid"
  // Leave it as is (pending/preparing/ready) so kitchen can see it

  await order.save();

  const populatedOrder = await Order.findById(orderId)
    .populate("items.menuItem", "name price")
    .populate("waiterId", "name")
    .populate("cashierId", "name")
    .populate("tableId", "tableNumber");

  emitEvent("orderUpdated", populatedOrder);

  // ✅ Automatically clear table if it's a dine-in order
  if (order.tableId) {
    const updatedTable = await Table.findByIdAndUpdate(order.tableId._id, {
      status: "available",
      currentOrderId: null
    }, { new: true });
    if (updatedTable) emitEvent("tableUpdated", updatedTable);
  }

  res.status(200).json({
    success: true,
    message: "Payment processed successfully" + (order.tableId ? ". Table has been freed." : ""),
    order: populatedOrder
  });
});
// ====================== GENERATE BILL (ENHANCED WITH AGGREGATION) ======================
export const generateBill = asyncHandler(async (req, res) => {
  const { orderId } = req.params;

  const order = await Order.findById(orderId)
    .populate("items.menuItem", "name price category")
    .populate("waiterId", "name")
    .populate("tableId", "tableNumber capacity")
    .populate("branchId", "name location contact");

  if (!order) throw new CustomError("Order not found", 404);
  assertBranchAccess(order.branchId, req.user, "Order");

  // Aggregate active (non-cancelled) items by menuItem ID with null-safe fallbacks
  const itemMap = new Map();

  order.items
    .filter((item) => item.status !== "cancelled")
    .forEach((item) => {
      const unitPrice = item.priceAtOrder ?? item.menuItem?.price ?? 0;
      const itemName = item.menuItem?.name || "Removed Menu Item";
      const itemCategory = item.menuItem?.category || "Other";
      const key = `${item.menuItem?._id?.toString() || item._id.toString()}:${unitPrice}`;

      if (itemMap.has(key)) {
        const existing = itemMap.get(key);
        existing.qty += item.quantity;
        existing.amount = existing.price * existing.qty;
      } else {
        itemMap.set(key, {
          name: itemName,
          category: itemCategory,
          price: unitPrice,
          qty: item.quantity,
          notes: item.notes || '',
          amount: unitPrice * item.quantity
        });
      }
    });

  // Convert map to array
  const aggregatedItems = Array.from(itemMap.values());

  // Calculate tax (5%)
  const TAX_RATE = 0.05;
  const subtotal = order.totalAmount;
  const discount = order.payment?.discount || 0;
  const taxableAmount = subtotal - discount;
  const tax = Math.round(taxableAmount * TAX_RATE);
  const finalTotal = taxableAmount + tax;

  const bill = {
    billNumber: `BILL-${order.orderNumber}`,
    orderNumber: order.orderNumber,
    date: new Date().toLocaleDateString("en-IN"),
    time: new Date().toLocaleTimeString("en-IN"),
    branch: order.branchId,
    table: order.tableId,
    waiter: order.waiterId?.name || "N/A",
    customer: order.customerName,
    items: aggregatedItems, // ✅ Using aggregated items
    summary: {
      subtotal: subtotal,
      discount: discount,
      taxableAmount: taxableAmount,
      tax: tax,
      total: finalTotal
    },
    payment: order.payment ? {
      method: order.payment.method,
      paidAmount: order.payment.amount,
      status: "Paid"
    } : null
  };

  res.status(200).json({
    success: true,
    bill
  });
});

// ====================== GET PENDING BILLS (ENHANCED) ======================
export const getPendingBills = asyncHandler(async (req, res) => {
  const { branchId } = req.user;
  const { status, sortBy = "createdAt", type } = req.query;

  // Default to ready and served orders
  const validStatuses = ["served"];
  const statuses = status ? status.split(",").filter(s => validStatuses.includes(s)) : validStatuses;

  const filter = {
    branchId,
    status: { $in: statuses }
  };

  // Add type filter if provided
  if (type && ['dine-in', 'parcel'].includes(type)) {
    filter.type = type;
  }

  const safeSortBy = ALLOWED_BILL_SORT_FIELDS.has(sortBy) ? sortBy : "createdAt";

  const orders = await Order.find(filter)
    .populate("items.menuItem", "name price")
    .populate("waiterId", "name email")
    .populate("tableId", "tableNumber")
    .sort({ [safeSortBy]: -1 })
    .lean();

  const bills = orders.map(order => ({
    orderId: order._id,
    orderNumber: order.orderNumber,
    tableNumber: order.tableId?.tableNumber || "Parcel",
    customerName: order.customerName,
    type: order.type,
    items: (order.items || [])
      .filter((item) => item.status !== "cancelled")
      .map(item => ({
        name: item.menuItem?.name || "Removed Menu Item",
        quantity: item.quantity,
        price: item.priceAtOrder ?? item.menuItem?.price ?? 0
      })),
    totalAmount: order.totalAmount,
    status: order.status,
    waiterId: order.waiterId?.name,
    createdAt: order.createdAt
  }));

  res.status(200).json({
    success: true,
    count: bills.length,
    bills
  });
});

// ====================== GET DAILY SUMMARY (ENHANCED) ======================
export const getDailySummary = asyncHandler(async (req, res) => {
  const { branchId, id: cashierId } = req.user;

  // Get today's start and end time
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const filter = {
    branchId,
    status: "paid",
    createdAt: { $gte: today, $lt: tomorrow }
  };

  // Get all paid orders for today with minimal projection
  const orders = await Order.find(filter)
    .select("type cashierId payment.amount payment.discount payment.method")
    .lean();

  // Compute all metrics in a single pass
  const totalOrders = orders.length;
  let totalSales = 0;
  let totalDiscount = 0;
  const paymentBreakdown = {};
  const typeBreakdown = {
    "dine-in": { count: 0, amount: 0 },
    "parcel": { count: 0, amount: 0 }
  };
  let cashierOrdersCount = 0;
  let cashierCollected = 0;
  const cashierIdStr = cashierId.toString();

  for (const order of orders) {
    const amount = order.payment?.amount || 0;
    const discount = order.payment?.discount || 0;
    const method = order.payment?.method || "unknown";

    totalSales += amount;
    totalDiscount += discount;

    if (!paymentBreakdown[method]) {
      paymentBreakdown[method] = { count: 0, amount: 0 };
    }
    paymentBreakdown[method].count += 1;
    paymentBreakdown[method].amount += amount;

    if (typeBreakdown[order.type]) {
      typeBreakdown[order.type].count += 1;
      typeBreakdown[order.type].amount += amount;
    }

    if (order.cashierId?.toString() === cashierIdStr) {
      cashierOrdersCount += 1;
      cashierCollected += amount;
    }
  }

  const averageOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;
  const cashierStats = {
    ordersProcessed: cashierOrdersCount,
    totalCollected: cashierCollected,
    averageTransaction: cashierOrdersCount > 0 ? Math.round(cashierCollected / cashierOrdersCount) : 0
  };

  res.status(200).json({
    success: true,
    date: today.toLocaleDateString("en-IN"),
    summary: {
      totalOrders,
      totalSales,
      totalDiscount,
      averageOrderValue,
      paymentBreakdown,
      typeBreakdown,
      cashierStats
    }
  });
});

// ====================== GET CASHIER STATS (ENHANCED) ======================
export const getCashierStats = asyncHandler(async (req, res) => {
  const { id: cashierId } = req.user;
  const { branchId } = req.user;

  // Get today's orders processed by this cashier
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const orders = await Order.find({
    cashierId,
    branchId,
    status: "paid",
    createdAt: { $gte: today, $lt: tomorrow }
  })
    .select("createdAt payment.amount payment.discount payment.method payment.paidAt")
    .lean();

  // Compute all stats in a single pass
  const totalOrders = orders.length;
  let totalAmount = 0;
  let totalDiscount = 0;
  const paymentMethods = {};
  const hourlyBreakdown = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    count: 0,
    amount: 0
  }));

  for (const order of orders) {
    const amount = order.payment?.amount || 0;
    const discount = order.payment?.discount || 0;
    const method = order.payment?.method || "unknown";

    totalAmount += amount;
    totalDiscount += discount;
    paymentMethods[method] = (paymentMethods[method] || 0) + 1;

    const paidAt = order.payment?.paidAt || order.createdAt;
    if (paidAt) {
      const hour = new Date(paidAt).getHours();
      if (Number.isInteger(hour) && hour >= 0 && hour < 24) {
        hourlyBreakdown[hour].count += 1;
        hourlyBreakdown[hour].amount += amount;
      }
    }
  }

  const averageTransaction = totalOrders > 0 ? Math.round(totalAmount / totalOrders) : 0;

  res.status(200).json({
    success: true,
    cashier: req.userDoc.name,
    date: today.toLocaleDateString("en-IN"),
    stats: {
      totalOrders,
      totalAmount,
      totalDiscount,
      averageTransaction,
      paymentMethods,
      hourlyBreakdown: hourlyBreakdown.filter(h => h.count > 0)
    }
  });
});

// ====================== APPLY DISCOUNT ======================
export const applyDiscount = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { discountType, discountValue } = req.body;

  if (!discountType || discountValue === undefined) {
    throw new CustomError("Discount type and value are required", 400);
  }

  if (!["percentage", "fixed"].includes(discountType)) {
    throw new CustomError("Discount type must be 'percentage' or 'fixed'", 400);
  }

  if (discountValue < 0) {
    throw new CustomError("Discount value must be positive", 400);
  }

  const order = await Order.findById(orderId);
  if (!order) throw new CustomError("Order not found", 404);

  if (order.status === "paid") {
    throw new CustomError("Cannot apply discount to paid order", 400);
  }

  let discount = 0;
  if (discountType === "percentage") {
    if (discountValue > 100) {
      throw new CustomError("Percentage discount cannot exceed 100%", 400);
    }
    discount = Math.round((order.totalAmount * discountValue) / 100);
  } else {
    discount = discountValue;
  }

  if (discount > order.totalAmount) {
    throw new CustomError("Discount cannot exceed order total", 400);
  }

  order.discount = {
    type: discountType,
    value: discountValue,
    amount: discount,
    appliedAt: new Date()
  };

  await order.save();

  res.status(200).json({
    success: true,
    message: "Discount applied successfully",
    order: {
      id: order._id,
      originalTotal: order.totalAmount,
      discountAmount: discount,
      finalAmount: order.totalAmount - discount
    }
  });
});

// ====================== REFUND ORDER ======================
export const refundOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { reason, refundAmount } = req.body;
  const { id: cashierId } = req.user;

  if (!reason) throw new CustomError("Refund reason is required", 400);

  const order = await Order.findById(orderId).populate('tableId');
  if (!order) throw new CustomError("Order not found", 404);
  assertBranchAccess(order.branchId, req.user, "Order");

  if (!order.payment || !order.payment.amount) {
    throw new CustomError("Order has not been paid yet", 400);
  }

  if (order.payment.status === "refunded" || order.payment.refund?.processedAt) {
    throw new CustomError("Order has already been refunded", 400);
  }

  const actualRefundAmount = refundAmount !== undefined ? Number(refundAmount) : order.payment.amount;

  if (!Number.isFinite(actualRefundAmount) || actualRefundAmount <= 0) {
    throw new CustomError("Refund amount must be a positive number", 400);
  }

  if (actualRefundAmount > order.payment.amount) {
    throw new CustomError("Refund amount cannot exceed paid amount", 400);
  }

  order.payment.refund = {
    amount: actualRefundAmount,
    reason: reason,
    processedBy: cashierId,
    processedAt: new Date()
  };

  // Mark order as cancelled if full refund
  if (actualRefundAmount === order.payment.amount) {
    order.payment.status = "refunded";
    order.status = "cancelled";
    
    // Free up table if dine-in
    if (order.tableId) {
      const updatedTable = await Table.findByIdAndUpdate(
        order.tableId._id,
        {
          status: "available",
          currentOrderId: null
        },
        { new: true }
      );
      if (updatedTable) emitEvent("tableUpdated", updatedTable);
    }
  }

  await order.save();
  emitEvent("orderUpdated", order);

  res.status(200).json({
    success: true,
    message: "Refund processed successfully",
    refund: {
      orderId: order._id,
      orderNumber: order.orderNumber,
      refundAmount: actualRefundAmount,
      reason: reason,
      processedAt: new Date()
    }
  });
});

// ====================== SPLIT BILL ======================
export const splitBill = asyncHandler(async (req, res) => {
  const { orderId, numberOfWays } = req.body;
  const ways = Number.parseInt(numberOfWays, 10);

  if (!orderId || !Number.isInteger(ways) || ways < 2 || ways > 50) {
    throw new CustomError("Order ID and numberOfWays (2 to 50) are required", 400);
  }

  const order = await Order.findById(orderId)
    .populate("items.menuItem", "name price")
    .lean();

  if (!order) throw new CustomError("Order not found", 404);
  assertBranchAccess(order.branchId, req.user, "Order");

  const totalAmount = order.totalAmount;
  const splitAmounts = calculateSplitAmounts(totalAmount, ways);

  const splits = splitAmounts.map((amount, i) => ({
    splitNumber: i + 1,
    amount,
    status: "pending"
  }));

  res.status(200).json({
    success: true,
    message: `Bill split into ${ways} parts`,
    billSplit: {
      orderId: order._id,
      orderNumber: order.orderNumber,
      totalAmount: totalAmount,
      numberOfWays: ways,
      splits: splits
    }
  });
});

// ====================== VOID TRANSACTION ======================
export const voidTransaction = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { reason } = req.body;
  const { id: cashierId } = req.user;

  if (!reason) throw new CustomError("Reason for void is required", 400);

  const order = await Order.findById(orderId).populate('tableId');
  if (!order) throw new CustomError("Order not found", 404);
  assertBranchAccess(order.branchId, req.user, "Order");

  if (order.status !== "paid") {
    throw new CustomError("Only paid orders can be voided", 400);
  }

  order.payment.status = "unpaid";
  order.payment.voided = {
    reason: reason,
    voidedBy: cashierId,
    voidedAt: new Date()
  };

  order.status = "served"; // Back to served status

  await order.save();
  emitEvent("orderUpdated", order);

  res.status(200).json({
    success: true,
    message: "Transaction voided successfully",
    order: {
      id: order._id,
      orderNumber: order.orderNumber,
      status: order.status
    }
  });
});