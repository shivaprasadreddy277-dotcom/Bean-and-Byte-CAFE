import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createDrink,
  deleteDrink,
  getDrinkById,
  getDrinks,
  updateDrink,
} from '../controllers/drinksController.js';
import { checkRole, verifyToken } from '../middleware/auth.js';

const router = Router();

const VALID_CATEGORIES = ['Espresso', 'Cold Coffee', 'Pour-Over', 'Tea & Matcha', 'Seasonal'];
const VALID_SORTS = ['price', '-price', 'name', '-name'];

// Public catalog endpoints
router.get(
  '/',
  [
    query('isIced').optional().isIn(['true', 'false']).withMessage('isIced must be true or false.'),
    query('category')
      .optional()
      .isIn(['All', ...VALID_CATEGORIES])
      .withMessage('Invalid category filter.'),
    query('sort').optional().isIn(VALID_SORTS).withMessage('Invalid sort parameter.'),
    query('search').optional().isString().isLength({ max: 100 }),
  ],
  getDrinks
);

router.get(
  '/:id',
  [param('id').isString().trim().notEmpty().withMessage('Drink ID is required.')],
  getDrinkById
);

// Manager-only menu management (strictly using PUT for updates)
router.post(
  '/',
  verifyToken,
  checkRole('manager'),
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters.'),
    body('description')
      .trim()
      .isLength({ min: 5, max: 320 })
      .withMessage('Description must be 5 to 320 characters.'),
    body('category').isIn(VALID_CATEGORIES).withMessage('Please select a valid category.'),
    body('price')
      .isFloat({ min: 20, max: 10000 })
      .withMessage('Price must be between ₹20 and ₹10,000.'),
    body('isIced').optional().isBoolean().withMessage('isIced must be a boolean.'),
    body('inStock').optional().isBoolean().withMessage('inStock must be a boolean.'),
    body('sizeOz').optional().isFloat({ min: 2, max: 32 }),
  ],
  createDrink
);

router.put(
  '/:id',
  verifyToken,
  checkRole('manager'),
  [
    param('id').isString().trim().notEmpty().withMessage('Drink ID is required.'),
    body('name').optional().trim().isLength({ min: 2, max: 80 }),
    body('description').optional().trim().isLength({ min: 5, max: 320 }),
    body('category').optional().isIn(VALID_CATEGORIES),
    body('price')
      .optional()
      .isFloat({ min: 20, max: 10000 })
      .withMessage('Price must be between ₹20 and ₹10,000.'),
    body('isIced').optional().isBoolean(),
    body('inStock').optional().isBoolean(),
    body('sizeOz').optional().isFloat({ min: 2, max: 32 }),
  ],
  updateDrink
);

router.delete(
  '/:id',
  verifyToken,
  checkRole('manager'),
  [param('id').isString().trim().notEmpty().withMessage('Drink ID is required.')],
  deleteDrink
);

export default router;
