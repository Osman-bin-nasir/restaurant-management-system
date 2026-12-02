import mongoose from 'mongoose';
import CustomError from './customError.js';

/** Escapes special regular-expression characters so user input cannot trigger ReDoS or operator injection. */
export const escapeRegex = (value = '') =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Escapes HTML special characters for safe interpolation inside email templates. */
export const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Parses and bounds pagination query parameters safely. */
export const parsePagination = (
  query = {},
  { defaultPage = 1, defaultLimit = 10, maxLimit = 100 } = {},
) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : defaultPage;
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1
      ? Math.min(parsedLimit, maxLimit)
      : defaultLimit;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

/** Ensures a branch-scoped resource belongs to the requesting user's branch unless admin. */
export const assertBranchAccess = (resourceBranchId, user, resourceLabel = 'Resource') => {
  if (!resourceBranchId || !user) return;
  if (user.role === 'admin' || user.role === 'super-admin') return;

  const targetBranch = resourceBranchId._id
    ? resourceBranchId._id.toString()
    : resourceBranchId.toString();
  const userBranch = user.branchId?.toString();

  if (!userBranch || targetBranch !== userBranch) {
    throw new CustomError(`Access denied: ${resourceLabel} belongs to another branch`, 403);
  }
};

/** Ensures a value is a valid MongoDB ObjectId, otherwise throws a 400 error. */
export const assertValidObjectId = (value, label = 'ID') => {
  if (!value || !mongoose.isValidObjectId(value)) {
    throw new CustomError(`Invalid ${label}`, 400);
  }
};

/** Parses a date string and throws a 400 error if invalid. */
export const parseValidDate = (value, label = 'date') => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new CustomError(`Invalid ${label}`, 400);
  }
  return parsed;
};

/** Splits an integer or currency amount evenly across N parts so their sum equals totalAmount exactly. */
export const calculateSplitAmounts = (totalAmount, numberOfWays) => {
  const totalPaise = Math.round(Number(totalAmount) * 100);
  const basePaise = Math.floor(totalPaise / numberOfWays);
  const remainderPaise = totalPaise - basePaise * numberOfWays;

  const amounts = [];
  for (let i = 0; i < numberOfWays; i += 1) {
    const sharePaise = basePaise + (i < remainderPaise ? 1 : 0);
    amounts.push(sharePaise / 100);
  }
  return amounts;
};
