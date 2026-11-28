const router = require('express').Router();
const { body } = require('express-validator');

const ctrl = require('../controllers/claimController');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

router.get('/mine', authenticate, ctrl.myClaims);
router.get('/received', authenticate, ctrl.receivedClaims);
router.patch(
  '/:id',
  authenticate,
  [body('status').isIn(['approved', 'rejected']).withMessage('status must be "approved" or "rejected".')],
  validate,
  ctrl.reviewClaim
);
router.delete('/:id', authenticate, ctrl.withdrawClaim);

module.exports = router;
