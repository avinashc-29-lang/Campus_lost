const router = require('express').Router();
const { body, query } = require('express-validator');

const ctrl = require('../controllers/itemController');
const claimCtrl = require('../controllers/claimController');
const { validate } = require('../middleware/validate');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { CATEGORIES, LOCATIONS, ITEM_TYPES, ITEM_STATUSES } = require('../utils/constants');

const createRules = [
  body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters.'),
  body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters.'),
  body('type').isIn(ITEM_TYPES).withMessage('type must be "lost" or "found".'),
  body('category').isIn(CATEGORIES).withMessage('Please choose a valid category.'),
  body('location').isIn(LOCATIONS).withMessage('Please choose a valid campus location.'),
  body('date').isISO8601().withMessage('A valid date (YYYY-MM-DD) is required.'),
  body('imageUrl').optional({ nullable: true }).isString(),
  body('contact').optional({ nullable: true }).isString().isLength({ max: 120 })
];

const updateRules = [
  body('title').optional().trim().isLength({ min: 3, max: 120 }),
  body('description').optional().trim().isLength({ min: 10, max: 2000 }),
  body('type').optional().isIn(ITEM_TYPES),
  body('category').optional().isIn(CATEGORIES),
  body('location').optional().isIn(LOCATIONS),
  body('date').optional().isISO8601(),
  body('status').optional().isIn(ITEM_STATUSES),
  body('imageUrl').optional({ nullable: true }).isString()
];

const listRules = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 60 }),
  query('type').optional().isIn([...ITEM_TYPES, 'all']),
  query('category').optional().isIn([...CATEGORIES, 'all']),
  query('location').optional().isIn([...LOCATIONS, 'all']),
  query('status').optional().isIn([...ITEM_STATUSES, 'all']),
  query('sort').optional().isIn(['date_desc', 'date_asc', 'oldest', 'title_asc'])
];

// Public reads
router.get('/', optionalAuth, listRules, validate, ctrl.listItems);
router.get('/meta', ctrl.itemMeta);
router.get('/:id', optionalAuth, ctrl.getItem);
router.get('/:id/similar', ctrl.similarItems);

// Protected writes
router.post('/', authenticate, createRules, validate, ctrl.createItem);
router.put('/:id', authenticate, updateRules, validate, ctrl.updateItem);
router.patch('/:id', authenticate, updateRules, validate, ctrl.updateItem);
router.delete('/:id', authenticate, ctrl.deleteItem);

// Claims belong to an item
router.post(
  '/:id/claims',
  authenticate,
  [
    body('message').trim().isLength({ min: 10, max: 1000 }).withMessage('Please describe why this item is yours (10-1000 characters).'),
    body('proof').optional({ nullable: true }).isString().isLength({ max: 1000 })
  ],
  validate,
  claimCtrl.createClaim
);

module.exports = router;
