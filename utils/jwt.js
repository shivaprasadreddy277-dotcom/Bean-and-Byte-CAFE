const jwt = require('jsonwebtoken');

function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (!envSecret || envSecret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return envSecret;
}

function validateJwtSecret() {
  getJwtSecret();
}

function signAuthToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });
}

function verifyAuthToken(token) {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === 'string' || !decoded || typeof decoded.id !== 'string') {
    throw new Error('Invalid token payload');
  }
  return {
    id: decoded.id,
    role: decoded.role === 'manager' ? 'manager' : 'customer',
    name: typeof decoded.name === 'string' ? decoded.name : 'Guest',
    email: typeof decoded.email === 'string' ? decoded.email : '',
  };
}

module.exports = { validateJwtSecret, signAuthToken, verifyAuthToken };
