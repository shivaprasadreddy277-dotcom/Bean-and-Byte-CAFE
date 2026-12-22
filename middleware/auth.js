const { verifyAuthToken } = require('../utils/jwt');
const { sendError } = require('../utils/response');

function verifyToken(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    sendError(res, 401, 'Authentication required. Please provide a Bearer token.');
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    sendError(res, 401, 'Authentication token is missing.');
    return;
  }

  try {
    req.user = verifyAuthToken(token);
    next();
  } catch {
    sendError(res, 401, 'Invalid or expired authentication token.');
  }
}

function checkRole(...allowedRoles) {
  return function roleCheck(req, res, next) {
    if (!req.user) {
      sendError(res, 401, 'Authentication required.');
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      sendError(res, 403, 'Access denied. Insufficient permissions for this action.');
      return;
    }
    next();
  };
}

module.exports = { verifyToken, checkRole };
