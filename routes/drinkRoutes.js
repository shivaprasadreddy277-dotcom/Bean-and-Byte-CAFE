const express = require('express');
const { body, param, query } = require('express-validator');
const { MENU_CATEGORIES } = require('../models/MenuItem');
const {
  createDrink,
  deleteDrink,
  getDrinkById,
  getDrinks,
  updateDrink,
} = require('../controllers/drinksController');
const { checkRole, verifyToken } = require('../middleware/auth');

const router = express.Router();

const validateItem = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters.'),
  body('description').trim().isLength({ min: 5, max: 500 }).withMessage('Description must be 5 to 500 characters.'),
  body('category').isIn(MENU_CATEGORIES).withMessage('Choose a valid café category.'),
  body('price').isFloat({ min: 1, max: 100000 }).withMessage('Price must be at least ₹1.'),
  body('image').optional().isString().isLength({ max: 1000 }),
  body('imageUrl').optional().isString().isLength({ max: 1000 }),
  body('customizations').optional().isArray({ max: 20 }),
  body('isAvailable').optional().isBoolean(),
  body('inStock').optional().isBoolean(),
  body('tags').optional().isArray({ max: 20 }),
];

router.get(
  '/',
  [
    query('category').optional().isIn(['All', ...MENU_CATEGORIES]),
    query('isIced').optional().isIn(['true', 'false']),
    query('available').optional().isIn(['true', 'false']),
    query('sort').optional().isIn(['price', '-price', 'name', '-name']),
    query('search').optional().isString().isLength({ max: 100 }),
  ],
  getDrinks
);
router.get('/:id', [param('id').isMongoId().withMessage('Invalid menu item ID.')], getDrinkById);
router.post('/', verifyToken, checkRole('manager'), validateItem, createDrink);
router.put('/:id', verifyToken, checkRole('manager'), [
  param('id').isMongoId().withMessage('Invalid menu item ID.'),
  body().isObject().withMessage('Request body must be an object.'),
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('description').optional().trim().isLength({ min: 5, max: 500 }),
  body('category').optional().isIn(MENU_CATEGORIES),
  body('price').optional().isFloat({ min: 1, max: 100000 }),
  body('isAvailable').optional().isBoolean(),
  body('inStock').optional().isBoolean(),
  body('image').optional().isString().isLength({ max: 1000 }),
  body('imageUrl').optional().isString().isLength({ max: 1000 }),
  body('customizations').optional().isArray({ max: 20 }),
], updateDrink);
router.patch('/:id', verifyToken, checkRole('manager'), [
  param('id').isMongoId().withMessage('Invalid menu item ID.'),
  body().isObject(),
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('description').optional().trim().isLength({ min: 5, max: 500 }),
  body('category').optional().isIn(MENU_CATEGORIES),
  body('price').optional().isFloat({ min: 1, max: 100000 }),
  body('isAvailable').optional().isBoolean(),
  body('inStock').optional().isBoolean(),
  body('image').optional().isString().isLength({ max: 1000 }),
  body('imageUrl').optional().isString().isLength({ max: 1000 }),
  body('customizations').optional().isArray({ max: 20 }),
], updateDrink);
router.delete('/:id', verifyToken, checkRole('manager'), [
  param('id').isMongoId().withMessage('Invalid menu item ID.'),
], deleteDrink);

module.exports = router;
