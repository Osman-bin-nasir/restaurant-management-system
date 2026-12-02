import jwt from 'jsonwebtoken';
import CustomError from '../utils/customError.js';
import User from '../models/User.js';

const userAuth = async (req, _res, next) => {
  const bearerHeader = req.headers.authorization;
  const bearerToken =
    typeof bearerHeader === 'string' && bearerHeader.startsWith('Bearer ')
      ? bearerHeader.slice(7).trim()
      : null;
  const token = req.cookies?.token || bearerToken;

  if (!token) return next(new CustomError('Not logged in', 401));

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id)
      .select('-password')
      .populate({
        path: 'role',
        select: 'name permissions',
        populate: { path: 'permissions', select: 'name' },
      })
      .populate('branchId', 'name location')
      .lean();

    if (!user) return next(new CustomError('User not found', 404));
    if (user.isActive === false) {
      return next(new CustomError('Account is deactivated. Contact administrator.', 403));
    }

    req.userDoc = user;
    req.user = {
      id: user._id,
      role: user.role?.name,
      permissions: user.role?.permissions?.map((p) => p.name) || [],
      branchId: user.branchId?._id,
      shift: user.shift,
      isAccountVerified: user.isAccountVerified,
    };

    next();
  } catch {
    return next(new CustomError('Invalid or expired token', 401));
  }
};

export default userAuth;
