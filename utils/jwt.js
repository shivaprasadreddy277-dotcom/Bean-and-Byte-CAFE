import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString('hex');

function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_FALLBACK;
}

export function signAuthToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });
}

export function verifyAuthToken(token) {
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
