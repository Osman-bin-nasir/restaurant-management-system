import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import userModel from '../models/User.js';
import Role from '../models/Role.js';
import Branch from '../models/Branch.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import CustomError from '../utils/customError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_SHIFTS = ['morning', 'evening', 'night'];

const findRoleByNameOrId = async (roleInput) => {
  if (!roleInput) return null;
  if (typeof roleInput === 'object' && roleInput._id) {
    return Role.findById(roleInput._id);
  }
  if (mongoose.isValidObjectId(roleInput)) {
    return Role.findById(roleInput);
  }
  return Role.findOne({ name: String(roleInput).trim() });
};

// Create new user (Admin only)
export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, roleName, role: roleBody, branchId, shift, employeeId, contact, isActive } = req.body;
  const requestedRole = roleName || roleBody;

  if (!name?.trim() || !email?.trim() || !password || !requestedRole) {
    throw new CustomError('Name, email, password, and role are required', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new CustomError('Invalid email format', 400);
  }

  if (password.length < 6) {
    throw new CustomError('Password must be at least 6 characters long', 400);
  }

  const existingUser = await userModel.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new CustomError('User with this email already exists', 409);
  }

  const role = await findRoleByNameOrId(requestedRole);
  if (!role) {
    throw new CustomError('Role not found', 404);
  }

  const resolvedBranchId = branchId || req.user?.branchId || null;
  if (resolvedBranchId) {
    if (!mongoose.isValidObjectId(resolvedBranchId)) {
      throw new CustomError('Invalid branch ID', 400);
    }
    const branchExists = await Branch.findById(resolvedBranchId).select('_id').lean();
    if (!branchExists) {
      throw new CustomError('Branch not found', 404);
    }
  }

  if (shift && !VALID_SHIFTS.includes(shift)) {
    throw new CustomError('Shift must be one of: morning, evening, night', 400);
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = await userModel.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: role._id,
    branchId: resolvedBranchId,
    shift: shift || undefined,
    employeeId: employeeId?.trim() || undefined,
    contact: contact?.trim() || undefined,
    isActive: typeof isActive === 'boolean' ? isActive : true,
    isAccountVerified: false,
  });

  const populatedUser = await userModel
    .findById(newUser._id)
    .select('-password')
    .populate('role', 'name')
    .populate('branchId', 'name location')
    .lean();

  res.status(201).json({
    success: true,
    message: 'User created successfully',
    user: populatedUser,
  });
});

// Get all users (Admin only)
export const getAllUsers = asyncHandler(async (_req, res) => {
  const users = await userModel
    .find()
    .select('-password')
    .populate('role', 'name')
    .populate('branchId', 'name location')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, users });
});

// Get single user by ID
export const getUserById = asyncHandler(async (req, res) => {
  const user = await userModel
    .findById(req.params.id)
    .select('-password')
    .populate('role', 'name')
    .populate('branchId', 'name location')
    .lean();

  if (!user) throw new CustomError('User not found', 404);

  res.status(200).json({ success: true, user });
});

// Update own profile
export const updateOwnProfile = asyncHandler(async (req, res) => {
  const { name, email, currentPassword, newPassword, contact } = req.body;
  const userId = req.user?.id;

  const user = await userModel.findById(userId);
  if (!user) throw new CustomError('User not found', 404);

  if (name?.trim()) user.name = name.trim();
  if (contact !== undefined) user.contact = String(contact).trim();

  if (email?.trim()) {
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      throw new CustomError('Invalid email format', 400);
    }
    const emailExists = await userModel.findOne({
      email: normalizedEmail,
      _id: { $ne: userId },
    });
    if (emailExists) throw new CustomError('Email already in use', 409);
    user.email = normalizedEmail;
  }

  if (newPassword) {
    if (!currentPassword) {
      throw new CustomError('Current password is required to set new password', 400);
    }
    if (newPassword.length < 6) {
      throw new CustomError('New password must be at least 6 characters long', 400);
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) throw new CustomError('Current password is incorrect', 401);

    user.password = await bcrypt.hash(newPassword, 10);
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      contact: user.contact,
    },
  });
});

// Update user (Admin/Manager or self)
export const updateUser = asyncHandler(async (req, res) => {
  const { name, email, role, roleName, branchId, shift, employeeId, contact, isActive } = req.body;
  const user = await userModel.findById(req.params.id);

  if (!user) throw new CustomError('User not found', 404);

  const isAdmin = req.user.role === 'admin' || req.user.role === 'manager';
  const isSelf = req.user.id?.toString() === req.params.id;

  if (!isAdmin && !isSelf) {
    throw new CustomError('Unauthorized to update this user', 403);
  }

  if (name?.trim()) user.name = name.trim();
  if (contact !== undefined) user.contact = String(contact).trim();

  if (email?.trim()) {
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      throw new CustomError('Invalid email format', 400);
    }
    const emailExists = await userModel.findOne({
      email: normalizedEmail,
      _id: { $ne: req.params.id },
    });
    if (emailExists) throw new CustomError('Email already in use', 409);
    user.email = normalizedEmail;
  }

  if (isAdmin) {
    const requestedRole = role || roleName;
    if (requestedRole) {
      const roleDoc = await findRoleByNameOrId(requestedRole);
      if (!roleDoc) throw new CustomError('Invalid role', 400);
      user.role = roleDoc._id;
    }

    if (branchId !== undefined) {
      if (branchId === '' || branchId === null) {
        user.branchId = null;
      } else {
        if (!mongoose.isValidObjectId(branchId)) {
          throw new CustomError('Invalid branch ID', 400);
        }
        user.branchId = branchId;
      }
    }

    if (shift !== undefined) {
      if (shift === '' || shift === null) {
        user.shift = undefined;
      } else if (!VALID_SHIFTS.includes(shift)) {
        throw new CustomError('Shift must be one of: morning, evening, night', 400);
      } else {
        user.shift = shift;
      }
    }

    if (employeeId !== undefined) user.employeeId = String(employeeId).trim();

    if (typeof isActive === 'boolean') {
      if (isSelf && !isActive) {
        throw new CustomError('Cannot deactivate your own account', 400);
      }
      user.isActive = isActive;
    }
  }

  await user.save();

  const updatedUser = await userModel
    .findById(user._id)
    .select('-password')
    .populate('role', 'name')
    .populate('branchId', 'name location')
    .lean();

  res.status(200).json({
    success: true,
    message: 'User updated successfully',
    user: updatedUser,
  });
});

// Delete user (Admin only)
export const deleteUser = asyncHandler(async (req, res) => {
  if (req.user.id?.toString() === req.params.id) {
    throw new CustomError('Cannot delete your own account', 400);
  }

  const user = await userModel.findById(req.params.id);
  if (!user) throw new CustomError('User not found', 404);

  await user.deleteOne();

  res.status(200).json({
    success: true,
    message: 'User deleted successfully',
  });
});

// Assign Role
export const assignRole = asyncHandler(async (req, res) => {
  const { roleName } = req.body;
  const { id: userId } = req.params;

  const user = await userModel.findById(userId);
  if (!user) throw new CustomError('User not found', 404);

  const role = await findRoleByNameOrId(roleName);
  if (!role) throw new CustomError('Role not found', 404);

  user.role = role._id;
  await user.save();

  const updatedUser = await userModel
    .findById(userId)
    .select('-password')
    .populate('role', 'name')
    .populate('branchId', 'name location')
    .lean();

  res.status(200).json({
    success: true,
    message: `Role '${role.name}' assigned successfully`,
    user: updatedUser,
  });
});
