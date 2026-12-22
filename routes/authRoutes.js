import { Router } from 'express';
import { body } from 'express-validator';
import { getMe, getUsers, login, register } from '../controllers/authController.js';
import { checkRole, verifyToken } from '../middleware/auth.js';

const router = Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters.'),
    body('email').trim().isEmail().withMessage('Please enter a valid email address.'),
    body('password')
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters long.'),
  ],
  register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Please enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  login
);

router.get('/me', verifyToken, getMe);
router.get('/users', verifyToken, checkRole('manager'), getUsers);

export default router;
