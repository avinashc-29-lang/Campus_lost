const { getRepos } = require('../data');
const { extractToken, verifyToken } = require('../utils/token');

/**
 * Authentication middleware.
 * Expects an "Authorization: Bearer <token>" header (sent by the browser client
 * and by Postman).
 */
async function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.'
    });
  }

  try {
    const payload = verifyToken(token);
    const user = await getRepos().users.findById(payload.sub);
    if (!user || user.isActive === false) {
      return res.status(401).json({ success: false, message: 'Account not found or deactivated.' });
    }
    req.user = {
      id: String(user.id),
      name: user.name,
      email: user.email,
      role: user.role,
      studentId: user.studentId
    };
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid token.'
    });
  }
}

/** Attach req.user when a valid token is present, but never block the request. */
async function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = verifyToken(token);
    const user = await getRepos().users.findById(payload.sub);
    if (user && user.isActive !== false) {
      req.user = { id: String(user.id), name: user.name, email: user.email, role: user.role };
    }
  } catch (_) {
    /* anonymous request */
  }
  return next();
}

/** Role guard - must run after authenticate. */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator access required.' });
  }
  return next();
}

module.exports = { authenticate, optionalAuth, requireAdmin };
