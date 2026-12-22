import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  closeShift,
  createShift,
  exportSalesGzip,
  getDashboardSummary,
  listShiftLogs,
} from '../controllers/reportsController.js';
import {
  getAllOrders,
  updateOrderStatus,
} from '../controllers/ordersController.js';
import { checkRole, verifyToken } from '../middleware/auth.js';

const router = Router();
const manager = [verifyToken, checkRole('manager')];
const statuses = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

router.get('/summary', ...manager, getDashboardSummary);
router.get('/orders', ...manager, getAllOrders);
router.put('/orders/:id/status', ...manager, [
  param('id').isMongoId().withMessage('Invalid order ID.'),
  body('status').isIn(statuses).withMessage('Invalid order status.'),
], updateOrderStatus);
router.get('/shifts', ...manager, listShiftLogs);
router.post('/shifts', ...manager, [
  body('shiftDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
  body('openingCash').optional().isFloat({ min: 0 }),
  body('notes').optional().isString().isLength({ max: 1000 }),
], createShift);
router.patch('/shifts/:id/close', ...manager, [
  param('id').isMongoId().withMessage('Invalid shift ID.'),
  body('closingCash').optional().isFloat({ min: 0 }),
], closeShift);
router.get('/sales/export', ...manager, exportSalesGzip);

export default router;
