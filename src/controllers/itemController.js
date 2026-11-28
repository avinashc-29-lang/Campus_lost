const { getRepos } = require('../data');
const { buildItemFilter, buildItemSort } = require('../data/query');
const { findDuplicates, tokenize } = require('../utils/duplicate');
const { CATEGORIES, LOCATIONS } = require('../utils/constants');

const ID_RE = /^[a-f0-9]{24}$/i;
const isObjectId = (value) => ID_RE.test(String(value || ''));

const canManage = (item, user) => Boolean(user) && (user.role === 'admin' || item.reporter === user.id);

/**
 * GET /api/items
 * Keyword search + filters (type, category, location, status) + sorting + paging.
 */
async function listItems(req, res, next) {
  try {
    const repos = getRepos();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(60, Math.max(1, parseInt(req.query.limit, 10) || 9));

    const filter = buildItemFilter(req.query);
    const sort = buildItemSort(req.query.sort);

    const { items, total } = await repos.items.list({
      filter,
      sort,
      skip: (page - 1) * limit,
      limit
    });

    return res.json({
      success: true,
      count: items.length,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit))
      },
      data: items
    });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/items/meta - filter options and category counts for the UI. */
async function itemMeta(req, res, next) {
  try {
    const repos = getRepos();
    const [byCategory, byStatus, byType] = await Promise.all([
      repos.items.countBy('category'),
      repos.items.countBy('status'),
      repos.items.countBy('type')
    ]);
    return res.json({
      success: true,
      categories: CATEGORIES,
      locations: LOCATIONS,
      counts: { byCategory, byStatus, byType }
    });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/items/:id */
async function getItem(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item id.' });
    }

    const item = await repos.items.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });

    const { items: claims } = await repos.claims.list({
      filter: { item: item.id },
      sort: { createdAt: -1 },
      limit: 50
    });

    const viewerCanManage = canManage(item, req.user);
    return res.json({
      success: true,
      data: item,
      claims: viewerCanManage ? claims : claims.filter((c) => c.claimant === (req.user && req.user.id)),
      permissions: { canManage: viewerCanManage, canClaim: Boolean(req.user) && !viewerCanManage && item.status === 'open' }
    });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/items/:id/similar - duplicate-alert preview for an existing item. */
async function similarItems(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item id.' });
    }
    const item = await repos.items.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });

    const { items: candidates } = await repos.items.list({
      filter: { $or: [{ category: item.category }, { location: item.location }] },
      sort: { createdAt: -1 },
      limit: 200
    });

    return res.json({ success: true, data: findDuplicates(item, candidates) });
  } catch (err) {
    return next(err);
  }
}

/** POST /api/items - report a lost or found item (protected). */
async function createItem(req, res, next) {
  try {
    const repos = getRepos();
    const body = req.body;

    const payload = {
      title: String(body.title).trim(),
      description: String(body.description).trim(),
      type: body.type,
      category: body.category,
      location: body.location,
      date: new Date(body.date).toISOString(),
      imageUrl: body.imageUrl ? String(body.imageUrl).trim() : '',
      contact: body.contact ? String(body.contact).trim() : '',
      tags: tokenize(`${body.title} ${body.category} ${body.location}`).slice(0, 8),
      status: 'open',
      reporter: req.user.id,
      reporterName: req.user.name,
      claimCount: 0
    };

    // Custom feature: look for a likely matching listing before saving.
    const { items: candidates } = await repos.items.list({
      filter: { $or: [{ category: payload.category }, { location: payload.location }] },
      sort: { createdAt: -1 },
      limit: 200
    });
    const duplicateAlerts = findDuplicates(payload, candidates);

    const created = await repos.items.create(payload);

    return res.status(201).json({
      success: true,
      message: 'Item reported successfully.',
      data: created,
      duplicateAlerts
    });
  } catch (err) {
    return next(err);
  }
}

/** PUT /api/items/:id - full update (owner or admin only). */
async function updateItem(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item id.' });
    }

    const item = await repos.items.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });
    if (!canManage(item, req.user)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own listings.' });
    }

    const patch = {};
    ['title', 'description', 'category', 'location', 'type', 'imageUrl', 'contact'].forEach((field) => {
      if (req.body[field] !== undefined) patch[field] = String(req.body[field]).trim();
    });
    if (req.body.date !== undefined) patch.date = new Date(req.body.date).toISOString();
    if (req.body.status !== undefined) patch.status = req.body.status;
    if (req.body.tags !== undefined && Array.isArray(req.body.tags)) patch.tags = req.body.tags;
    if (patch.title) patch.tags = tokenize(`${patch.title} ${patch.category || item.category}`).slice(0, 8);

    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, message: 'No fields supplied to update.' });
    }

    const updated = await repos.items.updateById(item.id, patch);
    return res.json({ success: true, message: 'Listing updated.', data: updated });
  } catch (err) {
    return next(err);
  }
}

/** DELETE /api/items/:id - owner or admin only. */
async function deleteItem(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item id.' });
    }

    const item = await repos.items.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });
    if (!canManage(item, req.user)) {
      return res.status(403).json({ success: false, message: 'You can only delete your own listings.' });
    }

    const { items: claims } = await repos.claims.list({ filter: { item: item.id }, limit: 200 });
    await Promise.all(claims.map((claim) => repos.claims.deleteById(claim.id)));
    await repos.items.deleteById(item.id);

    return res.json({ success: true, message: 'Listing and its claims were deleted.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listItems, itemMeta, getItem, similarItems, createItem, updateItem, deleteItem, isObjectId, canManage };
