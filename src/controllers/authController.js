const bcrypt = require('bcryptjs');
const { getRepos } = require('../data');
const { signToken } = require('../utils/token');

const publicUser = (user) => ({
  id: String(user.id),
  name: user.name,
  email: user.email,
  role: user.role,
  studentId: user.studentId || '',
  phone: user.phone || '',
  createdAt: user.createdAt
});

/** POST /api/auth/register */
async function register(req, res, next) {
  try {
    const repos = getRepos();
    const { name, email, password, studentId = '', phone = '' } = req.body;
    const normalisedEmail = String(email).toLowerCase().trim();

    const existing = await repos.users.findByEmail(normalisedEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please log in instead.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await repos.users.create({
      name: String(name).trim(),
      email: normalisedEmail,
      passwordHash,
      role: 'student',
      studentId: String(studentId || '').trim(),
      phone: String(phone || '').trim(),
      isActive: true
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: publicUser(user)
    });
  } catch (err) {
    return next(err);
  }
}

/** POST /api/auth/login */
async function login(req, res, next) {
  try {
    const repos = getRepos();
    const email = String(req.body.email || '').toLowerCase().trim();
    const user = await repos.users.findByEmail(email);

    // Same message for unknown email and wrong password (no user enumeration).
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    const ok = await bcrypt.compare(String(req.body.password || ''), user.passwordHash);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ success: false, message: 'This account has been deactivated.' });
    }

    const token = signToken(user);
    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: publicUser(user)
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 * JWTs are stateless, so the client discards its token; this endpoint exists so
 * the browser client has a single, explicit place to end a session.
 */
async function logout(req, res) {
  return res.json({ success: true, message: 'Logged out successfully.' });
}

/** GET /api/auth/me */
async function me(req, res, next) {
  try {
    const user = await getRepos().users.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.json({ success: true, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}

/** PATCH /api/auth/me - update profile details */
async function updateMe(req, res, next) {
  try {
    const patch = {};
    ['name', 'studentId', 'phone'].forEach((field) => {
      if (req.body[field] !== undefined) patch[field] = String(req.body[field]).trim();
    });
    if (req.body.password) {
      patch.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, message: 'No updatable fields supplied.' });
    }
    const updated = await getRepos().users.updateById(req.user.id, patch);
    return res.json({ success: true, message: 'Profile updated.', user: publicUser(updated) });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, logout, me, updateMe };
