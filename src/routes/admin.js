const router = require('express').Router();

const ctrl = require('../controllers/adminController');
const itemCtrl = require('../controllers/itemController');
const { authenticate, requireAdmin } = require('../middleware/auth');

// Every route in this file requires a valid token AND the admin role.
router.use(authenticate, requireAdmin);

router.get('/stats', ctrl.stats);
router.get('/users', ctrl.listUsers);
router.get('/claims', ctrl.listClaims);
router.get('/items', itemCtrl.listItems);
router.patch('/items/:id/status', ctrl.updateItemStatus);
router.delete('/items/:id', itemCtrl.deleteItem);

module.exports = router;
