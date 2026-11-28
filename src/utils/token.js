const jwt = require('jsonwebtoken');

const secret = () => process.env.JWT_SECRET || 'campus-lost-and-found-dev-secret';

function signToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, name: user.name },
    secret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function verifyToken(token) {
  return jwt.verify(token, secret());
}

/** Read the JWT from the "Authorization: Bearer <token>" header. */
function extractToken(req) {
  const header = req.headers.authorization || '';
  if (/^Bearer\s+/i.test(header)) return header.replace(/^Bearer\s+/i, '').trim();
  return null;
}

module.exports = { signToken, verifyToken, extractToken };
