const { getRepos } = require('../data');
const { isObjectId } = require('./itemController');
const { ITEM_STATUSES } = require('../utils/constants');

/** GET /api/admin/stats - portal-wide statistics for the admin dashboard. */
async function stats(req, res, next) {
  try {
    const repos = getRepos();
    const [
      totalItems,
      totalUsers,
      totalClaims,
      byCategory,
      byStatus,
      byType,
      byLocation,
      claimByStatus,
      recentItems,
      pendingClaims
    ] = await Promise.all([
      repos.items.count({}),
      repos.users.count({}),
      repos.claims.count({}),
      repos.items.countBy('category'),
      repos.items.countBy('status'),
      repos.items.countBy('type'),
      repos.items.countBy('location'),
      repos.claims.countBy('status'),
      repos.items.list({ filter: {}, sort: { createdAt: -1 }, limit: 5 }),
      repos.claims.list({ filter: { status: 'pending' }, sort: { createdAt: -1 }, limit: 5 })
    ]);

    const recovered = byStatus.find((s) => s.key === 'returned');

    return res.json({
      success: true,
      data: {
        totals: {
          items: totalItems,
          users: totalUsers,
          claims: totalClaims,
          recoveredItems: recovered ? recovered.count : 0,
          recoveryRate: totalItems ? Math.round(((recovered ? recovered.count : 0) / totalItems) * 100) : 0
        },
        breakdowns: { byCategory, byStatus, byType, byLocation, claimByStatus },
        recentItems: recentItems.items,
        pendingClaims: pendingClaims.items
      }
    });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/admin/users - registered accounts. */
async function listUsers(req, res, next) {
  try {
    const { items, total } = await getRepos().users.list({
      filter: {},
      sort: { createdAt: -1 },
      limit: 200
    });
    return res.json({
      success: true,
      count: items.length,
      total,
      data: items.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        studentId: u.studentId,
        createdAt: u.createdAt
      }))
    });
  } catch (err) {
    return next(err);
  }
}

/** PATCH /api/admin/items/:id/status - move a listing between statuses. */
async function updateItemStatus(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item id.' });
    }
    const status = req.body.status;
    if (!ITEM_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status must be one of: ${ITEM_STATUSES.join(', ')}`
      });
    }
    const item = await repos.items.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });

    const updated = await repos.items.updateById(item.id, { status });
    return res.json({ success: true, message: `Listing marked as ${status}.`, data: updated });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/admin/claims - all claims, optionally filtered by status. */
async function listClaims(req, res, next) {
  try {
    const filter = req.query.status && req.query.status !== 'all' ? { status: req.query.status } : {};
    const { items, total } = await getRepos().claims.list({
      filter,
      sort: { createdAt: -1 },
      limit: 200
    });
    return res.json({ success: true, count: items.length, total, data: items });
  } catch (err) {
    return next(err);
  }
}

module.exports = { stats, listUsers, updateItemStatus, listClaims };
