const express = require('express');
const { body, param } = require('express-validator');
const {
  createOrder,
  getAllOrders,
  getMyOrders,
  updateOrderStatus,
} = require('../controllers/ordersController');
const { checkRole, verifyToken } = require('../middleware/auth');

const router = express.Router();

const VALID_STATUSES = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

// Logged-in customer routes
router.post(
  '/',
  verifyToken,
  checkRole('customer', 'manager'),
  [
    body('items').isArray({ min: 1, max: 30 }).withMessage('Cart must contain 1 to 30 items.'),
    body('items.*.customizations').optional().isObject(),
    body('items.*.quantity')
      .isInt({ min: 1, max: 20 })
      .withMessage('Quantity must be between 1 and 20.'),
    body('notes').optional().isString().isLength({ max: 200 }),
    body('paymentMethod').isIn(['Card', 'Cash', 'UPI', 'Mobile']),
  ],
  createOrder
);

router.get('/my', verifyToken, checkRole('customer', 'manager'), getMyOrders);

// Manager-only order queue routes.
router.get('/', verifyToken, checkRole('manager'), getAllOrders);

router.put(
  '/:id/status',
  verifyToken,
  checkRole('manager'),
  [
    param('id').isString().trim().notEmpty().withMessage('Order ID is required.'),
    body('status').isIn(VALID_STATUSES).withMessage('Invalid order status.'),
  ],
  updateOrderStatus
);

module.exports = router;
