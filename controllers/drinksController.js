const { validationResult } = require('express-validator');
const { MenuItem } = require('../models/MenuItem');
const {
  escapeRegex,
  isSafeImageUrl,
  sendError,
  sendSuccess,
} = require('../utils/response');

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return true;
  sendError(res, 400, errors.array()[0].msg, errors.array());
  return false;
}

function getMenuPayload(body) {
  const payload = {};
  const fields = [
    'name',
    'description',
    'category',
    'price',
    'customizations',
    'isAvailable',
    'tags',
    'isIced',
    'tastingNotes',
    'sizeOz',
  ];
  for (const field of fields) {
    if (body[field] !== undefined) payload[field] = body[field];
  }
  if (body.inStock !== undefined) payload.isAvailable = body.inStock;
  if (body.image !== undefined || body.imageUrl !== undefined) {
    payload.image = body.image ?? body.imageUrl;
  }
  return payload;
}

async function getDrinks(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const filter = {};
    if (req.query.category && req.query.category !== 'All') {
      filter.category = req.query.category;
    }
    if (req.query.isIced !== undefined) filter.isIced = req.query.isIced === 'true';
    if (req.query.available === 'true') filter.isAvailable = true;
    if (req.query.search?.trim()) {
      const safePattern = escapeRegex(req.query.search.trim());
      filter.$or = [
        { name: { $regex: safePattern, $options: 'i' } },
        { description: { $regex: safePattern, $options: 'i' } },
        { category: { $regex: safePattern, $options: 'i' } },
        { tags: { $regex: safePattern, $options: 'i' } },
      ];
    }
    const sorts = {
      price: { price: 1 },
      '-price': { price: -1 },
      name: { name: 1 },
      '-name': { name: -1 },
    };
    const items = await MenuItem.find(filter).sort(sorts[req.query.sort] || { createdAt: -1 });
    sendSuccess(res, 200, items, 'Menu items retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

async function getDrinkById(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      sendError(res, 404, 'Menu item not found.');
      return;
    }
    sendSuccess(res, 200, item, 'Menu item retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

async function createDrink(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const payload = getMenuPayload(req.body);
    if (!isSafeImageUrl(String(payload.image || ''))) {
      sendError(res, 400, 'Image must be a valid http(s) URL or relative path.');
      return;
    }
    const item = await MenuItem.create(payload);
    sendSuccess(res, 201, item, 'Menu item added.');
  } catch (error) {
    next(error);
  }
}

async function updateDrink(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const updates = getMenuPayload(req.body);
    if (updates.image !== undefined && !isSafeImageUrl(String(updates.image))) {
      sendError(res, 400, 'Image must be a valid http(s) URL or relative path.');
      return;
    }
    const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) {
      sendError(res, 404, 'Menu item not found.');
      return;
    }
    sendSuccess(res, 200, item, 'Menu item updated.');
  } catch (error) {
    next(error);
  }
}

async function deleteDrink(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) {
      sendError(res, 404, 'Menu item not found.');
      return;
    }
    sendSuccess(res, 200, item, 'Menu item removed.');
  } catch (error) {
    next(error);
  }
}

module.exports = { getDrinks, getDrinkById, createDrink, updateDrink, deleteDrink };
