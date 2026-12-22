const express = require('express');
const { body } = require('express-validator');
const {
  exportSalesGzip,
  getDashboardSummary,
  listShiftLogs,
  saveShiftLog,
} = require('../controllers/reportsController');
const { checkRole, verifyToken } = require('../middleware/auth');

const router = express.Router();
const manager = [verifyToken, checkRole('manager')];

router.get('/summary', ...manager, getDashboardSummary);
router.get('/shift-logs', ...manager, listShiftLogs);
router.post('/shift-log', ...manager, [
  body('shiftDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
  body('openingCash').optional().isFloat({ min: 0 }),
  body('closingCash').optional().isFloat({ min: 0 }),
  body('notes').optional().isString().isLength({ max: 1000 }),
], saveShiftLog);
router.get('/export', ...manager, exportSalesGzip);

module.exports = router;
