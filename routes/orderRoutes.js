import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createOrder,
  getAllOrders,
  getMyOrders,
  updateOrderStatus,
} from '../controllers/ordersController.js';
import { checkRole, verifyToken } from '../middleware/auth.js';

const router = Router();

const VALID_STATUSES = ['Pending', 'Brewing', 'Ready', 'Completed'];

// Logged-in customer routes
router.post(
  '/',
  verifyToken,
  checkRole('customer', 'manager'),
  [
    body('items').isArray({ min: 1 }).withMessage('Cart must contain at least one drink.'),
    body('items.*.drinkId').isString().trim().notEmpty().withMessage('Each item needs a drinkId.'),
    body('items.*.quantity')
      .isInt({ min: 1, max: 20 })
      .withMessage('Quantity must be between 1 and 20.'),
    body('notes').optional().isString().isLength({ max: 200 }),
    body('paymentMethod').optional().isIn(['Card', 'Cash', 'Mobile']),
  ],
  createOrder
);

router.get('/my', verifyToken, checkRole('customer', 'manager'), getMyOrders);

// Manager-only order queue routes (strictly using PUT for status updates)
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

export default router;
