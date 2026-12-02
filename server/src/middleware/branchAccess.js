import mongoose from 'mongoose';
import { asyncHandler } from './asyncHandler.js';
import Role from '../models/Role.js';
import CustomError from '../utils/customError.js';

/**
 * Resolves a user's role name whether `user.role` is already a string,
 * a populated role document, or an ObjectId reference.
 */
const resolveRoleName = async (roleValue) => {
  if (!roleValue) return null;
  if (typeof roleValue === 'string') {
    if (!mongoose.isValidObjectId(roleValue)) return roleValue;
    const roleDoc = await Role.findById(roleValue).select('name').lean();
    return roleDoc?.name || roleValue;
  }
  if (typeof roleValue === 'object' && roleValue.name) {
    return roleValue.name;
  }
  if (mongoose.isValidObjectId(roleValue)) {
    const roleDoc = await Role.findById(roleValue).select('name').lean();
    return roleDoc?.name || null;
  }
  return null;
};

/**
 * Middleware to check if user has access to a specific branch.
 * Admins and managers can access any branch; other users can only access their assigned branch.
 */
export const checkBranchAccess = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new CustomError('Unauthorized: req.user is undefined', 401);
  }

  const branchId =
    (req.params && req.params.branchId) ||
    (req.body && req.body.branchId) ||
    (req.query && req.query.branchId);

  if (!branchId) {
    if (!req.user.branchId) {
      throw new CustomError('No branch assigned to user', 403);
    }
    req.branchId = req.user.branchId;
    return next();
  }

  if (!mongoose.isValidObjectId(branchId)) {
    throw new CustomError('Invalid branch ID', 400);
  }

  const roleName = await resolveRoleName(req.user.role);
  if (roleName === 'admin' || roleName === 'manager') {
    req.branchId = branchId;
    return next();
  }

  if (!req.user.branchId || req.user.branchId.toString() !== branchId.toString()) {
    throw new CustomError("Access denied: You don't have access to this branch", 403);
  }

  req.branchId = branchId;
  next();
});

/**
 * Middleware to ensure user has a branch assigned.
 */
export const requireBranch = asyncHandler(async (req, _res, next) => {
  if (!req.user?.branchId) {
    throw new CustomError('No branch assigned. Please contact admin.', 403);
  }

  req.branchId = req.user.branchId;
  next();
});
