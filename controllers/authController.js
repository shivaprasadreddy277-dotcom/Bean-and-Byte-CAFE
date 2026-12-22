import { validationResult } from 'express-validator';
import { User } from '../models/User.js';
import { signAuthToken } from '../utils/jwt.js';
import { sendError, sendSuccess } from '../utils/response.js';

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return true;
  sendError(res, 400, errors.array()[0].msg, errors.array());
  return false;
}

function sendAuthenticatedUser(res, status, user, message) {
  const id = String(user._id);
  const token = signAuthToken({
    id,
    role: user.role,
    name: user.name,
    email: user.email,
  });
  sendSuccess(
    res,
    status,
    {
      token,
      user: { id, name: user.name, email: user.email, role: user.role },
    },
    message
  );
}

export async function register(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const user = await User.create({
      name: req.body.name.trim(),
      email: req.body.email.trim().toLowerCase(),
      password: req.body.password,
      role: 'customer',
    });
    sendAuthenticatedUser(res, 201, user, 'Account created successfully.');
  } catch (error) {
    if (error.code === 11000) {
      sendError(res, 409, 'An account with this email already exists.');
      return;
    }
    next(error);
  }
}

export async function login(req, res, next) {
  if (!handleValidation(req, res)) return;
  try {
    const user = await User.findOne({ email: req.body.email.trim().toLowerCase() })
      .select('+password');
    if (!user || !(await user.comparePassword(req.body.password))) {
      sendError(res, 401, 'Invalid email or password.');
      return;
    }
    sendAuthenticatedUser(res, 200, user, 'Signed in successfully.');
  } catch (error) {
    next(error);
  }
}

export function getMe(req, res) {
  sendSuccess(res, 200, { user: req.user }, 'Profile fetched.');
}

export async function getUsers(_req, res, next) {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    sendSuccess(res, 200, users, 'Users retrieved successfully.');
  } catch (error) {
    next(error);
  }
}
