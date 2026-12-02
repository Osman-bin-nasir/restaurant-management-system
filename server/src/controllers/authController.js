import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import userModel from '../models/User.js';
import Role from '../models/Role.js';
import Branch from '../models/Branch.js';
import transporter from '../config/nodemailer.js';
import { EMAIL_VERIFY_TEMPLATE, PASSWORD_RESET_TEMPLATE } from '../config/emailTemplates.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import CustomError from '../utils/customError.js';
import { escapeHtml } from '../utils/helpers.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COOKIE_OPTIONS = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const generateOtp = () => String(crypto.randomInt(100000, 1000000));

const timingSafeOtpEquals = (storedOtp, providedOtp) => {
  if (!storedOtp || !providedOtp) return false;
  const a = Buffer.from(String(storedOtp));
  const b = Buffer.from(String(providedOtp));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

const sendEmailSafe = async (mailOptions) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return false;
  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.warn('Email delivery failed:', error.message);
    return false;
  }
};

// ====================== REGISTER ======================
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name?.trim() || !email?.trim() || !password) {
    throw new CustomError('Name, email, and password are required', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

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

  // Public self-registration always assigns the lowest-privilege default role
  // to prevent privilege escalation via client-supplied roleName.
  const defaultRoleName = 'waiter';
  const [role, defaultBranch] = await Promise.all([
    Role.findOne({ name: defaultRoleName }).populate('permissions', 'name'),
    Branch.findOne({ status: 'active' }).select('_id').lean(),
  ]);

  if (!role) {
    throw new CustomError('Default staff role not found', 500);
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = await userModel.create({
    name: trimmedName,
    email: normalizedEmail,
    password: hashedPassword,
    role: role._id,
    branchId: defaultBranch?._id || null,
    isActive: true,
    isAccountVerified: false,
  });

  const permissions = role.permissions?.map((p) => p.name) || [];

  const token = jwt.sign(
    {
      id: newUser._id,
      role: role.name,
      permissions,
      branchId: newUser.branchId,
      isAccountVerified: newUser.isAccountVerified,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  );

  res.cookie('token', token, COOKIE_OPTIONS());

  await sendEmailSafe({
    from: process.env.SENDER_EMAIL || process.env.EMAIL_USER,
    to: normalizedEmail,
    subject: 'Welcome to Restaurant Management System',
    html: `
      <h2>Welcome ${escapeHtml(trimmedName)}!</h2>
      <p>Your account has been created successfully.</p>
      <p>Please verify your email to complete the setup.</p>
    `,
  });

  res.status(201).json({
    success: true,
    message: 'Registered successfully. Please verify your email.',
    user: {
      id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      role: role.name,
      permissions,
      branchId: newUser.branchId,
      isAccountVerified: newUser.isAccountVerified,
    },
  });
});

// ====================== LOGIN ======================
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email?.trim() || !password) {
    throw new CustomError('Missing email or password', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();

  const user = await userModel.findOne({ email: normalizedEmail }).populate({
    path: 'role',
    populate: {
      path: 'permissions',
      select: 'name',
    },
  });

  if (!user) throw new CustomError('Invalid email or password', 401);

  if (user.isActive === false) {
    throw new CustomError('Account is deactivated. Please contact an administrator.', 403);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw new CustomError('Invalid email or password', 401);

  const permissions = user.role?.permissions?.map((p) => p.name) || [];

  const token = jwt.sign(
    {
      id: user._id,
      role: user.role?.name,
      permissions,
      branchId: user.branchId,
      shift: user.shift,
      isAccountVerified: user.isAccountVerified,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  );

  res.cookie('token', token, COOKIE_OPTIONS());

  res.json({
    success: true,
    message: 'Login successful',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role?.name,
      permissions,
      branchId: user.branchId,
      employeeId: user.employeeId,
      shift: user.shift,
      isAccountVerified: user.isAccountVerified,
    },
  });
});

// ====================== LOGOUT ======================
export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
  });

  res.json({ success: true, message: 'Logged out successfully' });
});

// ====================== SEND VERIFY OTP ======================
export const sendVerifyOtp = asyncHandler(async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new CustomError('Unauthorized', 401);

  const user = await userModel.findById(userId);
  if (!user) throw new CustomError('User not found', 404);

  if (user.isAccountVerified) throw new CustomError('Account already verified', 400);

  const otp = generateOtp();
  user.verifyOtp = otp;
  user.verifyOtpExpireAt = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save();

  const sent = await sendEmailSafe({
    from: process.env.SENDER_EMAIL || process.env.EMAIL_USER,
    to: user.email,
    subject: 'OTP to verify your account',
    html: EMAIL_VERIFY_TEMPLATE
      .replace('{{otp}}', escapeHtml(otp))
      .replace('{{email}}', escapeHtml(user.email)),
  });

  if (!sent) {
    throw new CustomError('Email service is not configured on this server', 503);
  }

  res.json({ success: true, message: 'OTP sent to email' });
});

// ====================== VERIFY EMAIL ======================
export const verifyEmail = asyncHandler(async (req, res) => {
  const userId = req.user?.id;
  const { otp } = req.body;

  if (!userId || !otp) throw new CustomError('Missing details', 400);

  const user = await userModel.findById(userId);
  if (!user) throw new CustomError('User not found', 404);

  if (!user.verifyOtp || user.verifyOtpExpireAt < Date.now()) {
    throw new CustomError('OTP expired', 400);
  }
  if (!timingSafeOtpEquals(user.verifyOtp, otp)) {
    throw new CustomError('Invalid OTP', 400);
  }

  user.isAccountVerified = true;
  user.verifyOtp = '';
  user.verifyOtpExpireAt = 0;
  await user.save();

  res.json({ success: true, message: 'Email verified successfully' });
});

// ====================== CHECK AUTH ======================
export const isAuthenticated = asyncHandler(async (req, res) => {
  const user = req.userDoc;
  if (!user) throw new CustomError('Not logged in', 401);

  res.json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role?.name,
      permissions: user.role?.permissions?.map((p) => p.name) || [],
      branchId: user.branchId?._id || user.branchId || null,
      employeeId: user.employeeId,
      shift: user.shift,
      isAccountVerified: user.isAccountVerified,
    },
  });
});

// ====================== SOCKET AUTH TOKEN ======================
export const getSocketToken = asyncHandler(async (req, res) => {
  if (!req.user?.id) throw new CustomError('Not logged in', 401);

  const socketToken = jwt.sign(
    {
      id: req.user.id,
      role: req.user.role,
      branchId: req.user.branchId || null,
      scope: 'socket',
    },
    process.env.JWT_SECRET,
    { expiresIn: '2h' },
  );

  res.set('Cache-Control', 'no-store');
  res.json({ success: true, token: socketToken });
});

// ====================== SEND RESET OTP ======================
export const sendResetOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email?.trim()) throw new CustomError('Please provide email', 400);

  const normalizedEmail = email.trim().toLowerCase();
  const user = await userModel.findOne({ email: normalizedEmail });
  if (!user) throw new CustomError('User not found', 404);

  const otp = generateOtp();
  user.resetOtp = otp;
  user.resetOtpExpireAt = Date.now() + 15 * 60 * 1000; // 15 minutes
  await user.save();

  const sent = await sendEmailSafe({
    from: process.env.SENDER_EMAIL || process.env.EMAIL_USER,
    to: user.email,
    subject: 'OTP to reset your password',
    html: PASSWORD_RESET_TEMPLATE
      .replace('{{otp}}', escapeHtml(otp))
      .replace('{{email}}', escapeHtml(user.email)),
  });

  if (!sent) {
    throw new CustomError('Email service is not configured on this server', 503);
  }

  res.json({ success: true, message: 'Password reset OTP sent to email' });
});

// ====================== VERIFY RESET OTP ======================
export const verifyResetOtp = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email?.trim() || !otp || !newPassword) {
    throw new CustomError('Missing details', 400);
  }

  if (newPassword.length < 6) {
    throw new CustomError('Password must be at least 6 characters long', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await userModel.findOne({ email: normalizedEmail });
  if (!user) throw new CustomError('User not found', 404);

  if (!user.resetOtp || user.resetOtpExpireAt < Date.now()) {
    throw new CustomError('OTP expired', 400);
  }
  if (!timingSafeOtpEquals(user.resetOtp, otp)) {
    throw new CustomError('Invalid OTP', 400);
  }

  user.password = await bcrypt.hash(newPassword, 10);
  user.resetOtp = '';
  user.resetOtpExpireAt = 0;
  await user.save();

  res.json({ success: true, message: 'Password reset successful' });
});
