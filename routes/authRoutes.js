const express = require('express');
const { body } = require('express-validator');
const {
  getMe,
  getUsers,
  login,
  register,
} = require('../controllers/authController');
const { checkRole, verifyToken } = require('../middleware/auth');

const router = express.Router();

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

module.exports = router;
