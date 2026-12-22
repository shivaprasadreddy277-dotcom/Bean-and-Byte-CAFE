import crypto from 'node:crypto';
import { validationResult } from 'express-validator';
import { Drink } from '../models/Drink.js';
import { Order } from '../models/Order.js';
import { isUsingMongo } from '../utils/db.js';
import { memoryStore } from '../utils/memoryStore.js';
import { sendError, sendSuccess } from '../utils/response.js';
import { recordPosTransaction } from '../utils/sqlite.js';

const MILK_UPCHARGE = {
  'Whole Milk': 0,
  'Skim Milk': 0,
  'No Milk': 0,
  'Oat Milk': 60,
  'Almond Milk': 60,
  'Coconut Milk': 60,
};

const EXTRA_SHOT_PRICE = 80;
const SYRUP_PRICE = 45;

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 400, errors.array()[0].msg, errors.array());
    return false;
  }
  return true;
}

function generateOrderNumber() {
  const suffix = crypto.randomInt(1050, 9999);
  return `BB-${suffix}`;
}

function findDrink(id, callback) {
  if (isUsingMongo()) {
    Drink.findById(id)
      .then((drink) => callback(null, drink))
      .catch(callback);
    return;
  }

  try {
    callback(null, memoryStore.findDrinkById(id));
  } catch (err) {
    callback(err);
  }
}

function verifyOrderItems(items, index, verifiedItems, total, res, callback) {
  if (index >= items.length) {
    callback(null, { verifiedItems, total });
    return;
  }

  const reqItem = items[index];
  findDrink(String(reqItem.drinkId), (err, drink) => {
    if (err) {
      callback(err);
      return;
    }
    if (!drink) {
      sendError(res, 404, 'One or more selected drinks are no longer available.');
      return;
    }
    if (!drink.inStock) {
      sendError(res, 400, `${drink.name} is currently out of stock.`);
      return;
    }

    const milk = reqItem.customizations?.milk ?? 'Whole Milk';
    const extraShot = Boolean(reqItem.customizations?.extraShot);
    const syrups = Array.isArray(reqItem.customizations?.syrups)
      ? reqItem.customizations.syrups.map((s) => String(s).trim()).filter(Boolean).slice(0, 4)
      : [];
    const qty = Math.max(1, Math.min(20, Math.floor(Number(reqItem.quantity))));

    const milkFee = MILK_UPCHARGE[milk] ?? 0;
    const shotFee = extraShot ? EXTRA_SHOT_PRICE : 0;
    const syrupFee = syrups.length * SYRUP_PRICE;
    const unitPrice = Number((drink.price + milkFee + shotFee + syrupFee).toFixed(2));

    verifiedItems.push({
      drink: String(drink._id),
      name: drink.name,
      quantity: qty,
      unitPrice,
      customizations: { milk, extraShot, syrups },
    });

    verifyOrderItems(items, index + 1, verifiedItems, total + unitPrice * qty, res, callback);
  });
}

export function createOrder(req, res, next) {
  if (!handleValidation(req, res)) return;
  if (!req.user) {
    sendError(res, 401, 'Authentication required to place an order.');
    return;
  }

  const { items, notes, paymentMethod } = req.body;
  verifyOrderItems(items, 0, [], 0, res, (err, result) => {
    if (err) {
      next(err);
      return;
    }
    if (!result) return;

    const totalPrice = Number(result.total.toFixed(2));
    const orderNumber = generateOrderNumber();
    const orderPayload = {
      orderNumber,
      user: req.user.id,
      customerName: req.user.name,
      items: result.verifiedItems,
      totalPrice,
      status: 'Pending',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 200) : '',
    };

    const finishOrder = (orderErr, created) => {
      if (orderErr) {
        next(orderErr);
        return;
      }

      recordPosTransaction(
        {
          orderRef: orderNumber,
          customerName: req.user.name,
          amount: totalPrice,
          paymentMethod:
            paymentMethod === 'Cash' || paymentMethod === 'Mobile' ? paymentMethod : 'Card',
        },
        (ledgerErr) => {
          if (ledgerErr) {
            next(ledgerErr);
            return;
          }
          sendSuccess(res, 201, created, `Order ${orderNumber} placed successfully.`);
        }
      );
    };

    if (isUsingMongo()) {
      Order.create(orderPayload)
        .then((created) => finishOrder(null, created))
        .catch(finishOrder);
      return;
    }

    try {
      finishOrder(null, memoryStore.createOrder(orderPayload));
    } catch (createErr) {
      finishOrder(createErr);
    }
  });
}

export function getMyOrders(req, res, next) {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }

  if (isUsingMongo()) {
    Order.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .then((orders) => sendSuccess(res, 200, orders, 'Your orders retrieved successfully.'))
      .catch(next);
    return;
  }
  sendSuccess(
    res,
    200,
    memoryStore.findOrders({ userId: req.user.id }),
    'Your orders retrieved successfully.'
  );
}

export function getAllOrders(req, res, next) {
  const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : undefined;
  const validStatuses = ['Pending', 'Brewing', 'Ready', 'Completed'];
  const status = validStatuses.includes(statusParam) ? statusParam : undefined;

  if (isUsingMongo()) {
    Order.find(status ? { status } : {})
      .sort({ createdAt: -1 })
      .then((orders) => sendSuccess(res, 200, orders, 'All orders retrieved successfully.'))
      .catch(next);
    return;
  }
  sendSuccess(res, 200, memoryStore.findOrders({ status }), 'All orders retrieved successfully.');
}

export function updateOrderStatus(req, res, next) {
  if (!handleValidation(req, res)) return;

  const id = String(req.params.id);
  const { status } = req.body;
  const finishUpdate = (updated) => {
    if (!updated) {
      sendError(res, 404, 'Order not found.');
      return;
    }
    sendSuccess(res, 200, updated, `Order status updated to ${status}.`);
  };

  if (isUsingMongo()) {
    Order.findByIdAndUpdate(id, { status }, { new: true, runValidators: true })
      .then(finishUpdate)
      .catch(next);
    return;
  }

  try {
    finishUpdate(memoryStore.updateOrderStatus(id, status));
  } catch (err) {
    next(err);
  }
}
