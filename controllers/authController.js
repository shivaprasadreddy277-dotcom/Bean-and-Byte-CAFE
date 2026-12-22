import bcrypt from 'bcryptjs';
import { validationResult } from 'express-validator';
import { User } from '../models/User.js';
import { isUsingMongo } from '../utils/db.js';
import { signAuthToken } from '../utils/jwt.js';
import { memoryStore } from '../utils/memoryStore.js';
import { sendError, sendSuccess } from '../utils/response.js';

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 400, errors.array()[0].msg, errors.array());
    return false;
  }
  return true;
}

function sendAuthenticatedUser(res, status, user, id, message) {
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
      user: {
        id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
    message
  );
}

export function register(req, res, next) {
  if (!handleValidation(req, res)) return;

  const { name, email, password } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();
  const userData = {
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
    role: 'customer',
  };

  if (isUsingMongo()) {
    User.findOne({ email: normalizedEmail })
      .then((existing) => {
        if (existing) {
          sendError(res, 409, 'An account with this email already exists.');
          return;
        }

        return User.create(userData).then((user) =>
          sendAuthenticatedUser(
            res,
            201,
            user,
            String(user._id),
            'Account created successfully.'
          )
        );
      })
      .catch(next);
    return;
  }

  memoryStore.createUser(userData, (err, user) => {
    if (err) {
      next(err);
      return;
    }
    sendAuthenticatedUser(res, 201, user, user._id, 'Account created successfully.');
  });
}

export function login(req, res, next) {
  if (!handleValidation(req, res)) return;

  const { email, password } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();

  const finishLogin = (user, id, comparePassword) => {
    if (!user) {
      sendError(res, 401, 'Invalid email or password.');
      return;
    }

    comparePassword((err, isMatch) => {
      if (err) {
        next(err);
        return;
      }
      if (!isMatch) {
        sendError(res, 401, 'Invalid email or password.');
        return;
      }
      sendAuthenticatedUser(res, 200, user, id, 'Signed in successfully.');
    });
  };

  if (isUsingMongo()) {
    User.findOne({ email: normalizedEmail })
      .select('+password')
      .then((user) => {
        if (!user) {
          sendError(res, 401, 'Invalid email or password.');
          return;
        }
        finishLogin(user, String(user._id), (callback) =>
          user.comparePassword(String(password), callback)
        );
      })
      .catch(next);
    return;
  }

  const user = memoryStore.findUserByEmail(normalizedEmail);
  if (!user) {
    sendError(res, 401, 'Invalid email or password.');
    return;
  }
  finishLogin(user, user._id, (callback) =>
    bcrypt.compare(String(password), user.password, callback)
  );
}

export function getMe(req, res) {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }
  sendSuccess(res, 200, { user: req.user }, 'Profile fetched.');
}

export function getUsers(_req, res, next) {
  if (!isUsingMongo()) {
    sendSuccess(res, 200, memoryStore.listUsers(), 'Users retrieved successfully.');
    return;
  }

  User.find()
    .select('-password')
    .sort({ createdAt: -1 })
    .then((users) => sendSuccess(res, 200, users, 'Users retrieved successfully.'))
    .catch(next);
}
