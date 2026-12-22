import { Router } from 'express';
import {
  exportSalesGzip,
  getDashboardSummary,
  listShiftLogs,
  saveShiftLog,
} from '../controllers/reportsController.js';
import { checkRole, verifyToken } from '../middleware/auth.js';

const router = Router();

// Manager-only reporting, shift logs, and .pipe() gzip stream export
router.get('/summary', verifyToken, checkRole('manager'), getDashboardSummary);
router.get('/shift-logs', verifyToken, checkRole('manager'), listShiftLogs);
router.post('/shift-log', verifyToken, checkRole('manager'), saveShiftLog);
router.get('/export', verifyToken, checkRole('manager'), exportSalesGzip);

export default router;
