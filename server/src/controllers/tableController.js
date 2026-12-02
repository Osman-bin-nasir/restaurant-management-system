import { emitEvent } from '../utils/socket.js';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import Branch from '../models/Branch.js';
import CustomError from '../utils/customError.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { assertBranchAccess } from '../utils/helpers.js';

const ALLOWED_TABLE_SORT_FIELDS = new Set(['tableNumber', 'capacity', 'status', 'createdAt']);

// ====================== CREATE TABLE ======================
export const createTable = asyncHandler(async (req, res) => {
  const { tableNumber, capacity, branchId } = req.body;
  const userBranchId = req.user.branchId;

  const parsedTableNumber = Number(tableNumber);
  const parsedCapacity = Number(capacity);

  if (!Number.isFinite(parsedTableNumber) || parsedTableNumber < 1 || !Number.isFinite(parsedCapacity)) {
    throw new CustomError('Valid numeric table number and capacity are required', 400);
  }

  if (parsedCapacity < 1 || parsedCapacity > 20) {
    throw new CustomError('Capacity must be between 1 and 20', 400);
  }

  const targetBranch = branchId || userBranchId;
  if (!targetBranch) {
    throw new CustomError('Branch ID is required', 400);
  }

  const [branch, existingTable] = await Promise.all([
    Branch.findById(targetBranch).select('_id').lean(),
    Table.findOne({ tableNumber: parsedTableNumber, branchId: targetBranch }).select('_id').lean(),
  ]);

  if (!branch) throw new CustomError('Branch not found', 404);
  if (existingTable) {
    throw new CustomError(`Table ${parsedTableNumber} already exists in this branch`, 409);
  }

  const newTable = await Table.create({
    tableNumber: parsedTableNumber,
    capacity: parsedCapacity,
    branchId: targetBranch,
    status: 'available',
  });

  const populatedTable = await Table.findById(newTable._id)
    .populate('branchId', 'name location')
    .lean();

  res.status(201).json({
    success: true,
    message: 'Table created successfully',
    table: populatedTable,
  });
});

// ====================== GET ALL TABLES ======================
export const getAllTables = asyncHandler(async (req, res) => {
  const { branchId, status, sortBy = 'tableNumber' } = req.query;
  const userBranchId = req.user.branchId;

  const filter = {};
  if (branchId) {
    filter.branchId = branchId;
  } else if (userBranchId) {
    filter.branchId = userBranchId;
  }

  if (status && ['available', 'occupied', 'reserved'].includes(status)) {
    filter.status = status;
  }

  const safeSortBy = ALLOWED_TABLE_SORT_FIELDS.has(sortBy) ? sortBy : 'tableNumber';

  const tables = await Table.find(filter)
    .populate('branchId', 'name location')
    .populate('currentOrderId', 'orderNumber totalAmount status')
    .populate('mergedWith', 'tableNumber')
    .sort({ [safeSortBy]: 1 })
    .lean();

  const stats = { total: tables.length, available: 0, occupied: 0, reserved: 0 };
  for (const table of tables) {
    if (table.status === 'available') stats.available += 1;
    else if (table.status === 'occupied') stats.occupied += 1;
    else if (table.status === 'reserved') stats.reserved += 1;
  }

  res.status(200).json({
    success: true,
    count: tables.length,
    stats,
    tables,
  });
});

// ====================== GET TABLE BY ID ======================
export const getTableById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [table, orderHistory] = await Promise.all([
    Table.findById(id)
      .populate('branchId', 'name location contact')
      .populate('currentOrderId')
      .populate('mergedWith', 'tableNumber capacity')
      .lean(),
    Order.find({ tableId: id })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('waiterId', 'name')
      .select('orderNumber totalAmount status createdAt')
      .lean(),
  ]);

  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  res.status(200).json({
    success: true,
    table,
    orderHistory,
  });
});

// ====================== UPDATE TABLE ======================
export const updateTable = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { tableNumber, capacity, status } = req.body;

  const table = await Table.findById(id);
  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (status) {
    const validStatuses = ['available', 'occupied', 'reserved'];
    if (!validStatuses.includes(status)) {
      throw new CustomError(`Status must be one of: ${validStatuses.join(', ')}`, 400);
    }

    if (status === 'occupied' && !table.currentOrderId) {
      throw new CustomError('Cannot set to occupied without an active order', 400);
    }
  }

  if (tableNumber !== undefined) {
    const parsedNumber = Number(tableNumber);
    if (!Number.isFinite(parsedNumber) || parsedNumber < 1) {
      throw new CustomError('Table number must be a positive number', 400);
    }

    const existingTable = await Table.findOne({
      tableNumber: parsedNumber,
      branchId: table.branchId,
      _id: { $ne: id },
    }).select('_id').lean();

    if (existingTable) {
      throw new CustomError(`Table ${parsedNumber} already exists in this branch`, 409);
    }

    table.tableNumber = parsedNumber;
  }

  if (capacity !== undefined) {
    const parsedCapacity = Number(capacity);
    if (!Number.isFinite(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 20) {
      throw new CustomError('Capacity must be between 1 and 20', 400);
    }
    table.capacity = parsedCapacity;
  }

  if (status) table.status = status;

  await table.save();

  const updatedTable = await Table.findById(id)
    .populate('branchId', 'name location')
    .populate('currentOrderId', 'orderNumber totalAmount')
    .lean();

  res.status(200).json({
    success: true,
    message: 'Table updated successfully',
    table: updatedTable,
  });
});

// ====================== DELETE TABLE ======================
export const deleteTable = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const table = await Table.findById(id);
  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (table.status === 'occupied') {
    throw new CustomError('Cannot delete occupied table', 400);
  }

  if (table.currentOrderId) {
    throw new CustomError('Cannot delete table with active order', 400);
  }

  await table.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Table deleted successfully',
  });
});

// ====================== UPDATE TABLE STATUS ======================
export const updateTableStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) throw new CustomError('Status is required', 400);

  const validStatuses = ['available', 'occupied', 'reserved'];
  if (!validStatuses.includes(status)) {
    throw new CustomError(`Status must be one of: ${validStatuses.join(', ')}`, 400);
  }

  const table = await Table.findById(id);
  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (status === 'available') {
    table.currentOrderId = null;
    table.mergedWith = [];
  }

  if (status === 'occupied' && !table.currentOrderId) {
    throw new CustomError('Cannot set to occupied without an active order', 400);
  }

  table.status = status;
  await table.save();

  const updatedTable = await Table.findById(id)
    .populate('branchId', 'name')
    .populate('currentOrderId', 'orderNumber totalAmount')
    .lean();

  emitEvent('tableUpdated', updatedTable);

  res.status(200).json({
    success: true,
    message: `Table status updated to ${status}`,
    table: updatedTable,
  });
});

// ====================== GET AVAILABLE TABLES ======================
export const getAvailableTables = asyncHandler(async (req, res) => {
  const { branchId, minCapacity } = req.query;
  const userBranchId = req.user.branchId;

  const filter = {
    status: 'available',
    branchId: branchId || userBranchId,
  };

  if (minCapacity) {
    const parsedMin = Number.parseInt(minCapacity, 10);
    if (Number.isFinite(parsedMin) && parsedMin > 0) {
      filter.capacity = { $gte: parsedMin };
    }
  }

  const tables = await Table.find(filter)
    .populate('branchId', 'name location')
    .sort({ tableNumber: 1 })
    .lean();

  res.status(200).json({
    success: true,
    count: tables.length,
    tables,
  });
});

// ====================== MERGE TABLES ======================
export const mergeTables = asyncHandler(async (req, res) => {
  const { tableIds } = req.body;

  if (!tableIds || !Array.isArray(tableIds) || tableIds.length < 2) {
    throw new CustomError('At least 2 table IDs are required to merge', 400);
  }

  const tables = await Table.find({ _id: { $in: tableIds } });

  if (tables.length !== tableIds.length) {
    throw new CustomError('One or more tables not found', 404);
  }

  const branchIds = [...new Set(tables.map((t) => t.branchId.toString()))];
  if (branchIds.length > 1) {
    throw new CustomError('Cannot merge tables from different branches', 400);
  }
  assertBranchAccess(branchIds[0], req.user, 'Tables');

  const occupiedTable = tables.find((t) => t.status === 'occupied');
  if (occupiedTable) {
    throw new CustomError(`Table ${occupiedTable.tableNumber} is occupied`, 400);
  }

  const [primaryTable, ...secondaryTables] = tables;

  primaryTable.mergedWith = secondaryTables.map((t) => t._id);
  primaryTable.capacity = tables.reduce((sum, t) => sum + t.capacity, 0);
  primaryTable.status = 'reserved';

  await Promise.all([
    primaryTable.save(),
    Table.updateMany(
      { _id: { $in: secondaryTables.map((t) => t._id) } },
      { $set: { status: 'reserved', mergedWith: [primaryTable._id] } },
    ),
  ]);

  const mergedTable = await Table.findById(primaryTable._id)
    .populate('branchId', 'name')
    .populate('mergedWith', 'tableNumber capacity')
    .lean();

  res.status(200).json({
    success: true,
    message: `Tables merged successfully. Total capacity: ${primaryTable.capacity}`,
    table: mergedTable,
  });
});

// ====================== SPLIT TABLES ======================
export const splitTables = asyncHandler(async (req, res) => {
  const { tableId } = req.body;

  if (!tableId) throw new CustomError('Table ID is required', 400);

  const table = await Table.findById(tableId).populate('mergedWith');
  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (!table.mergedWith || table.mergedWith.length === 0) {
    throw new CustomError('This table is not merged', 400);
  }

  if (table.status === 'occupied') {
    throw new CustomError('Cannot split occupied table', 400);
  }

  const mergedTableIds = table.mergedWith.map((t) => t._id);
  const secondaryCapacity = table.mergedWith.reduce((sum, t) => sum + t.capacity, 0);
  const originalCapacity = Math.max(1, table.capacity - secondaryCapacity);

  await Table.updateMany(
    { _id: { $in: mergedTableIds } },
    { $set: { status: 'available', mergedWith: [] } },
  );

  table.capacity = originalCapacity;
  table.mergedWith = [];
  table.status = 'available';
  await table.save();

  const updatedTables = await Table.find({
    _id: { $in: [...mergedTableIds, table._id] },
  })
    .populate('branchId', 'name')
    .lean();

  res.status(200).json({
    success: true,
    message: 'Tables split successfully',
    tables: updatedTables,
  });
});

// ====================== RESERVE TABLE ======================
export const reserveTable = asyncHandler(async (req, res) => {
  const { tableId, customerName, reservationTime, guestCount } = req.body;

  if (!tableId || !customerName) {
    throw new CustomError('Table ID and customer name are required', 400);
  }

  const table = await Table.findById(tableId);
  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (table.status === 'occupied') {
    throw new CustomError('Table is currently occupied', 400);
  }

  if (guestCount && guestCount > table.capacity) {
    throw new CustomError(
      `Table capacity is ${table.capacity}, requested ${guestCount} guests`,
      400,
    );
  }

  table.status = 'reserved';
  await table.save();

  emitEvent('tableUpdated', table);

  res.status(200).json({
    success: true,
    message: 'Table reserved successfully',
    table: {
      id: table._id,
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      status: table.status,
      customerName,
      reservationTime,
      guestCount,
    },
  });
});

// ====================== ASSIGN TABLE TO ORDER ======================
export const assignTableToOrder = asyncHandler(async (req, res) => {
  const { tableId, orderId } = req.body;

  if (!tableId || !orderId) {
    throw new CustomError('Table ID and Order ID are required', 400);
  }

  const [table, order] = await Promise.all([
    Table.findById(tableId),
    Order.findById(orderId),
  ]);

  if (!table) throw new CustomError('Table not found', 404);
  if (!order) throw new CustomError('Order not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (table.status === 'occupied' && table.currentOrderId) {
    throw new CustomError('Table already has an active order', 400);
  }

  table.status = 'occupied';
  table.currentOrderId = orderId;
  order.tableId = tableId;

  await Promise.all([table.save(), order.save()]);

  const updatedTable = await Table.findById(tableId)
    .populate('currentOrderId', 'orderNumber totalAmount status')
    .populate('branchId', 'name')
    .lean();

  emitEvent('tableUpdated', updatedTable);

  res.status(200).json({
    success: true,
    message: 'Table assigned to order successfully',
    table: updatedTable,
  });
});

// ====================== GET TABLE STATS ======================
export const getTableStats = asyncHandler(async (req, res) => {
  const { branchId } = req.query;
  const userBranchId = req.user.branchId;
  const targetBranch = branchId || userBranchId;

  const tables = await Table.find({ branchId: targetBranch })
    .select('status capacity')
    .lean();

  let available = 0;
  let occupied = 0;
  let reserved = 0;
  let totalCapacity = 0;

  for (const table of tables) {
    if (table.status === 'available') available += 1;
    else if (table.status === 'occupied') occupied += 1;
    else if (table.status === 'reserved') reserved += 1;
    totalCapacity += table.capacity || 0;
  }

  const stats = {
    total: tables.length,
    available,
    occupied,
    reserved,
    totalCapacity,
    occupancyRate: tables.length > 0 ? ((occupied / tables.length) * 100).toFixed(2) : 0,
  };

  res.status(200).json({
    success: true,
    branchId: targetBranch,
    stats,
  });
});

// ====================== CLEAR TABLE (After Payment) ======================
export const clearTable = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const table = await Table.findById(id);
  if (!table) throw new CustomError('Table not found', 404);
  assertBranchAccess(table.branchId, req.user, 'Table');

  if (table.currentOrderId) {
    const order = await Order.findById(table.currentOrderId).select('status').lean();
    if (order && order.status !== 'paid' && order.status !== 'cancelled') {
      throw new CustomError('Order must be paid or cancelled first', 400);
    }
  }

  table.status = 'available';
  table.currentOrderId = null;
  await table.save();

  emitEvent('tableUpdated', table);

  res.status(200).json({
    success: true,
    message: 'Table cleared successfully',
    table,
  });
});
