const router = require('express').Router();
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');

const ctrl = require('../controllers/authController');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

// Brute-force protection on the authentication endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts from this IP. Please try again in 15 minutes.' }
});

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 3, max: 80 }).withMessage('Name must be 3-80 characters.'),
    body('email').isEmail().withMessage('A valid email address is required.').normalizeEmail(),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters.')
      .matches(/[A-Za-z]/)
      .withMessage('Password must contain at least one letter.')
      .matches(/[0-9]/)
      .withMessage('Password must contain at least one number.'),
    body('studentId').optional().trim().isLength({ max: 30 }),
    body('phone').optional().trim().isLength({ max: 20 })
  ],
  validate,
  ctrl.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().withMessage('A valid email address is required.').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required.')
  ],
  validate,
  ctrl.login
);

router.post('/logout', ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.patch(
  '/me',
  authenticate,
  [
    body('name').optional().trim().isLength({ min: 3, max: 80 }),
    body('password').optional().isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
  ],
  validate,
  ctrl.updateMe
);

module.exports = router;
