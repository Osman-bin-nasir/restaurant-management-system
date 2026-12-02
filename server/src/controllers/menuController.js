import Menu from '../models/MenuItem.js';
import CustomError from '../utils/customError.js';
import { uploadImageBuffer } from '../config/multer.js';
import { assertBranchAccess } from '../utils/helpers.js';

const parseBoolean = (value, fallback) => {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
};

const parseIngredients = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return undefined;
};

export const createMenuItem = async (req, res, next) => {
  try {
    const {
      name,
      category,
      price,
      description,
      cookingTime,
      availability,
      ingredients,
      branchId,
    } = req.body;

    const numericPrice = Number(price);
    if (!name?.trim() || !category?.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      return next(new CustomError('Valid name, category, and non-negative price are required', 400));
    }

    const targetBranchId = branchId || req.user?.branchId;
    if (!targetBranchId) {
      return next(new CustomError('Branch ID is required', 400));
    }

    const imageUrl = req.file ? await uploadImageBuffer(req.file) : null;

    const payload = {
      name: name.trim(),
      category: category.trim(),
      price: numericPrice,
      description: description?.trim() || '',
      branchId: targetBranchId,
      image: imageUrl,
      availability: parseBoolean(availability, true),
    };

    if (cookingTime !== undefined && cookingTime !== '') {
      const parsedTime = Number(cookingTime);
      if (Number.isFinite(parsedTime) && parsedTime > 0) {
        payload.cookingTime = parsedTime;
      }
    }

    const parsedIngredients = parseIngredients(ingredients);
    if (parsedIngredients !== undefined) {
      payload.ingredients = parsedIngredients;
    }

    const newItem = await Menu.create(payload);

    res.status(201).json({
      success: true,
      message: 'Menu item created',
      data: newItem,
    });
  } catch (error) {
    next(error);
  }
};

export const getAllMenuItems = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, max-age=0, must-revalidate');
    const filter = {};
    if (req.query.branchId) {
      filter.branchId = req.query.branchId;
    }
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.available === 'true') {
      filter.availability = true;
    }

    const menu = await Menu.find(filter)
      .populate('branchId', 'name location')
      .lean();
    res.json({ success: true, MenuItems: menu });
  } catch (error) {
    next(error);
  }
};

export const getMenuById = async (req, res, next) => {
  try {
    const menu = await Menu.findById(req.params.id)
      .populate('branchId', 'name location')
      .lean();
    if (!menu) return next(new CustomError('Menu item not found', 404));
    res.json({ success: true, MenuItem: menu });
  } catch (error) {
    next(error);
  }
};

export const updateMenuItem = async (req, res, next) => {
  try {
    const existing = await Menu.findById(req.params.id);
    if (!existing) return next(new CustomError('Menu item not found', 404));

    assertBranchAccess(existing.branchId, req.user, 'Menu item');

    const {
      name,
      category,
      price,
      description,
      cookingTime,
      availability,
      ingredients,
      branchId,
    } = req.body;

    const updateData = {};
    if (name !== undefined && String(name).trim()) updateData.name = String(name).trim();
    if (category !== undefined && String(category).trim()) updateData.category = String(category).trim();
    if (price !== undefined && price !== '') {
      const numericPrice = Number(price);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return next(new CustomError('Price must be a non-negative number', 400));
      }
      updateData.price = numericPrice;
    }
    if (description !== undefined) updateData.description = String(description).trim();
    if (cookingTime !== undefined && cookingTime !== '') {
      const parsedTime = Number(cookingTime);
      if (Number.isFinite(parsedTime) && parsedTime > 0) {
        updateData.cookingTime = parsedTime;
      }
    }
    if (availability !== undefined) {
      updateData.availability = parseBoolean(availability, existing.availability);
    }
    const parsedIngredients = parseIngredients(ingredients);
    if (parsedIngredients !== undefined) {
      updateData.ingredients = parsedIngredients;
    }
    if (branchId && (req.user?.role === 'admin' || req.user?.role === 'super-admin')) {
      updateData.branchId = branchId;
    }

    if (req.file) {
      updateData.image = await uploadImageBuffer(req.file);
    }

    const menu = await Menu.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    res.json({ success: true, message: 'Menu updated', data: menu });
  } catch (error) {
    next(error);
  }
};

export const deleteMenuItem = async (req, res, next) => {
  try {
    const existing = await Menu.findById(req.params.id);
    if (!existing) return next(new CustomError('Menu item not found', 404));

    assertBranchAccess(existing.branchId, req.user, 'Menu item');

    await existing.deleteOne();
    res.json({ success: true, message: 'Menu item deleted' });
  } catch (error) {
    next(error);
  }
};
