const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const { MenuItem } = require('../models/MenuItem');
const { Order } = require('../models/Order');
const { PosTransaction } = require('../models/PosTransaction');
const { sendError, sendSuccess } = require('../utils/response');
const { calculateOrderPricing, OrderPricingError } = require('../utils/orderPricing');

const VALID_STATUSES = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return true;
  sendError(res, 400, errors.array()[0].msg, errors.array());
  return false;
}

function orderNumber() {
  return `BB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function createOrder(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const requestedItems = req.body.items;
    if (!Array.isArray(requestedItems) || requestedItems.length === 0 || requestedItems.length > 30) {
      sendError(res, 400, 'An order must contain between 1 and 30 menu items.');
      return;
    }
    const ids = requestedItems.map(function getMenuItemId(item) {
      return String(item.menuItemId || item.drinkId || '');
    });
    if (ids.some(function isInvalidObjectId(id) {
      return !mongoose.isValidObjectId(id);
    })) {
      sendError(res, 400, 'Each order item must reference a valid menu item.');
      return;
    }
    const menuItems = await MenuItem.find({ _id: { $in: ids } });
    let orderPricing;
    try {
      orderPricing = calculateOrderPricing(requestedItems, menuItems);
    } catch (error) {
      if (error instanceof OrderPricingError) {
        sendError(res, 400, error.message);
        return;
      }
      throw error;
    }

    const taxRate = process.env.SALES_TAX_RATE ? Number(process.env.SALES_TAX_RATE) : 0;
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 0.3) {
      sendError(res, 500, 'SALES_TAX_RATE must be between 0 and 0.3.');
      return;
    }
    const subtotal = orderPricing.subtotal;
    const tax = Number((subtotal * taxRate).toFixed(2));
    const paymentMethod = req.body.paymentMethod === 'Mobile' ? 'UPI' : req.body.paymentMethod;
    if (!['Cash', 'Card', 'UPI'].includes(paymentMethod)) {
      sendError(res, 400, 'Select Cash, Card, or UPI as the payment method.');
      return;
    }
    const order = await Order.create({
      orderNumber: orderNumber(),
      customer: req.user.id,
      customerName: req.user.name,
      items: orderPricing.items,
      subtotal,
      tax,
      totalAmount: Number((subtotal + tax).toFixed(2)),
      paymentMethod,
      paymentStatus: paymentMethod === 'Cash' ? 'Unpaid' : 'Demo - not processed',
      status: 'Pending',
      notes: typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 200) : '',
    });

    try {
      await PosTransaction.create({
        order: order._id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        amount: order.totalAmount,
        paymentMethod,
        paymentStatus: order.paymentStatus,
      });
    } catch (error) {
      await Order.deleteOne({ _id: order._id });
      throw error;
    }
    sendSuccess(res, 201, order, `Order ${order.orderNumber} placed successfully.`);
  } catch (error) {
    next(error);
  }
}

async function getMyOrders(req, res, next) {
  try {
    const orders = await Order.find({ customer: req.user.id }).sort({ createdAt: -1 });
    sendSuccess(res, 200, orders, 'Your orders retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

async function getAllOrders(req, res, next) {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'All') {
      if (!VALID_STATUSES.includes(req.query.status)) {
        sendError(res, 400, 'Invalid order status filter.');
        return;
      }
      filter.status = req.query.status;
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    sendSuccess(res, 200, orders, 'Orders retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

async function updateOrderStatus(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true, runValidators: true }
    );
    if (!order) {
      sendError(res, 404, 'Order not found.');
      return;
    }
    sendSuccess(res, 200, order, `Order status updated to ${order.status}.`);
  } catch (error) {
    next(error);
  }
}

module.exports = { createOrder, getMyOrders, getAllOrders, updateOrderStatus };
