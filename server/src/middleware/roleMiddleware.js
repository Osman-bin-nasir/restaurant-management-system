import mongoose from 'mongoose';
import { asyncHandler } from './asyncHandler.js';
import Role from '../models/Role.js';
import CustomError from '../utils/customError.js';

export const roleMiddleware = (...allowedRoles) =>
  asyncHandler(async (req, _res, next) => {
    const user = req.user;
    if (!user) throw new CustomError('Not authenticated', 401);

    let roleName = user.role;
    if (typeof roleName === 'object' && roleName?.name) {
      roleName = roleName.name;
    } else if (typeof roleName !== 'string' || mongoose.isValidObjectId(roleName)) {
      const roleDoc = await Role.findById(user.role).select('name').lean();
      if (!roleDoc) throw new CustomError('Role not found', 404);
      roleName = roleDoc.name;
    }

    if (!allowedRoles.includes(roleName)) {
      throw new CustomError('Access denied', 403);
    }

    next();
  });

export default roleMiddleware;
