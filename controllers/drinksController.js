import { validationResult } from 'express-validator';
import { Drink } from '../models/Drink.js';
import { isUsingMongo } from '../utils/db.js';
import { memoryStore } from '../utils/memoryStore.js';
import { escapeRegex, isSafeImageUrl, sendError, sendSuccess } from '../utils/response.js';

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 400, errors.array()[0].msg, errors.array());
    return false;
  }
  return true;
}

export function getDrinks(req, res, next) {
  if (!handleValidation(req, res)) return;

  const category = typeof req.query.category === 'string' ? req.query.category.trim() : undefined;
  const isIcedParam = typeof req.query.isIced === 'string' ? req.query.isIced.trim() : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
  const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : undefined;

  const isIced =
    isIcedParam === 'true' ? true : isIcedParam === 'false' ? false : undefined;

  if (isUsingMongo()) {
    const query = {};
    if (category && category !== 'All') {
      query.category = category;
    }
    if (typeof isIced === 'boolean') {
      query.isIced = isIced;
    }
    if (search && search.length > 0) {
      const safePattern = escapeRegex(search);
      query.$or = [
        { name: { $regex: safePattern, $options: 'i' } },
        { description: { $regex: safePattern, $options: 'i' } },
        { category: { $regex: safePattern, $options: 'i' } },
        { tastingNotes: { $regex: safePattern, $options: 'i' } },
        { tags: { $regex: safePattern, $options: 'i' } },
      ];
    }

    let sortSpec = { createdAt: -1 };
    switch (sort) {
      case 'price':
        sortSpec = { price: 1 };
        break;
      case '-price':
        sortSpec = { price: -1 };
        break;
      case 'name':
        sortSpec = { name: 1 };
        break;
      case '-name':
        sortSpec = { name: -1 };
        break;
      default:
        sortSpec = { createdAt: -1 };
        break;
    }

    Drink.find(query)
      .sort(sortSpec)
      .then((drinks) => sendSuccess(res, 200, drinks, 'Drinks retrieved successfully.'))
      .catch(next);
    return;
  }

  const drinks = memoryStore.findDrinks({ category, isIced, search, sort });
  sendSuccess(res, 200, drinks, 'Drinks retrieved successfully.');
}

export function getDrinkById(req, res, next) {
  if (!handleValidation(req, res)) return;

  const id = String(req.params.id);
  if (isUsingMongo()) {
    Drink.findById(id).then((drink) => sendDrinkById(res, drink)).catch(next);
    return;
  }

  sendDrinkById(res, memoryStore.findDrinkById(id));
}

function sendDrinkById(res, drink) {
  if (!drink) {
    sendError(res, 404, 'Drink not found.');
    return;
  }
  sendSuccess(res, 200, drink, 'Drink retrieved successfully.');
}

export function createDrink(req, res, next) {
  if (!handleValidation(req, res)) return;

  const body = req.body;
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  if (!isSafeImageUrl(imageUrl)) {
    sendError(res, 400, 'Image URL must be a valid http(s) URL or relative path.');
    return;
  }

  const tagsArray = Array.isArray(body.tags)
    ? body.tags.map((t) => String(t).trim()).filter(Boolean)
    : typeof body.tags === 'string'
      ? body.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const payload = {
    name: String(body.name).trim(),
    description: String(body.description).trim(),
    category: body.category,
    price: Number(body.price),
    isIced: Boolean(body.isIced),
    tags: tagsArray,
    inStock: body.inStock !== undefined ? Boolean(body.inStock) : true,
    imageUrl,
    tastingNotes: typeof body.tastingNotes === 'string' ? body.tastingNotes.trim() : '',
    sizeOz: body.sizeOz !== undefined ? Number(body.sizeOz) : 12,
  };

  if (isUsingMongo()) {
    Drink.create(payload)
      .then((drink) => sendSuccess(res, 201, drink, 'Drink added to menu.'))
      .catch(next);
    return;
  }
  const drink = memoryStore.createDrink(payload);
  sendSuccess(res, 201, drink, 'Drink added to menu.');
}

export function updateDrink(req, res, next) {
  if (!handleValidation(req, res)) return;

  const id = String(req.params.id);
  const body = req.body;

  const updates = {};
  if (typeof body.name === 'string') updates.name = body.name.trim();
  if (typeof body.description === 'string') updates.description = body.description.trim();
  if (typeof body.category === 'string') updates.category = body.category;
  if (body.price !== undefined) updates.price = Number(body.price);
  if (typeof body.isIced === 'boolean') updates.isIced = body.isIced;
  if (typeof body.inStock === 'boolean') updates.inStock = body.inStock;
  if (typeof body.tastingNotes === 'string') updates.tastingNotes = body.tastingNotes.trim();
  if (body.sizeOz !== undefined) updates.sizeOz = Number(body.sizeOz);

  if (body.imageUrl !== undefined) {
    const imageUrl = String(body.imageUrl).trim();
    if (!isSafeImageUrl(imageUrl)) {
      sendError(res, 400, 'Image URL must be a valid http(s) URL or relative path.');
      return;
    }
    updates.imageUrl = imageUrl;
  }

  if (body.tags !== undefined) {
    updates.tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof body.tags === 'string'
        ? body.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
  }

  if (isUsingMongo()) {
    Drink.findByIdAndUpdate(id, updates, { new: true, runValidators: true })
      .then((updated) => sendUpdatedDrink(res, updated))
      .catch(next);
    return;
  }
  sendUpdatedDrink(res, memoryStore.updateDrink(id, updates));
}

function sendUpdatedDrink(res, updated) {
  if (!updated) {
    sendError(res, 404, 'Drink not found.');
    return;
  }
  sendSuccess(res, 200, updated, 'Drink updated successfully.');
}

export function deleteDrink(req, res, next) {
  if (!handleValidation(req, res)) return;

  const id = String(req.params.id);
  if (isUsingMongo()) {
    Drink.findByIdAndDelete(id).then((removed) => sendDeletedDrink(res, removed)).catch(next);
    return;
  }
  sendDeletedDrink(res, memoryStore.deleteDrink(id));
}

function sendDeletedDrink(res, removed) {
  if (!removed) {
    sendError(res, 404, 'Drink not found.');
    return;
  }
  sendSuccess(res, 200, removed, 'Drink removed from menu.');
}
