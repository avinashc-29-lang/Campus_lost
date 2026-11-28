const { getRepos } = require('../data');
const { isObjectId } = require('./itemController');

/** POST /api/items/:id/claims - submit a claim on a listing (protected). */
async function createClaim(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item id.' });
    }

    const item = await repos.items.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });

    if (item.reporter === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot claim your own listing.' });
    }
    if (item.status !== 'open') {
      return res.status(409).json({
        success: false,
        message: `This listing is already ${item.status} and is not accepting new claims.`
      });
    }

    const { items: existing } = await repos.claims.list({
      filter: { item: item.id, claimant: req.user.id, status: 'pending' },
      limit: 5
    });
    if (existing.length) {
      return res.status(409).json({ success: false, message: 'You already have a pending claim on this item.' });
    }

    const claim = await repos.claims.create({
      item: item.id,
      itemTitle: item.title,
      claimant: req.user.id,
      claimantName: req.user.name,
      claimantEmail: req.user.email,
      message: String(req.body.message).trim(),
      proof: String(req.body.proof || '').trim(),
      status: 'pending',
      reviewedBy: '',
      reviewedAt: null,
      reviewNote: ''
    });

    await repos.items.updateById(item.id, { claimCount: (item.claimCount || 0) + 1 });

    return res.status(201).json({ success: true, message: 'Claim submitted. The reporter will review it.', data: claim });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/claims/mine - claims I have submitted. */
async function myClaims(req, res, next) {
  try {
    const repos = getRepos();
    const { items, total } = await repos.claims.list({
      filter: { claimant: req.user.id },
      sort: { createdAt: -1 },
      limit: 100
    });
    return res.json({ success: true, count: items.length, total, data: items });
  } catch (err) {
    return next(err);
  }
}

/** GET /api/claims/received - claims submitted on my listings. */
async function receivedClaims(req, res, next) {
  try {
    const repos = getRepos();
    const { items: myItems } = await repos.items.list({
      filter: { reporter: req.user.id },
      limit: 500
    });
    const ids = myItems.map((i) => i.id);
    if (!ids.length) return res.json({ success: true, count: 0, data: [] });

    const all = await Promise.all(
      ids.map((id) => repos.claims.list({ filter: { item: id }, sort: { createdAt: -1 }, limit: 100 }))
    );
    const claims = all
      .flatMap((r) => r.items)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.json({ success: true, count: claims.length, data: claims });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/claims/:id - approve or reject a claim.
 * Only the reporter who owns the listing, or an administrator, may review.
 */
async function reviewClaim(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid claim id.' });
    }

    const claim = await repos.claims.findById(req.params.id);
    if (!claim) return res.status(404).json({ success: false, message: 'Claim not found.' });

    const item = await repos.items.findById(claim.item);
    const isOwner = item && item.reporter === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the item reporter or an administrator can review this claim.' });
    }
    if (claim.status !== 'pending') {
      return res.status(409).json({ success: false, message: `This claim is already ${claim.status}.` });
    }

    const status = req.body.status;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be "approved" or "rejected".' });
    }

    const updated = await repos.claims.updateById(claim.id, {
      status,
      reviewedBy: req.user.name,
      reviewedAt: new Date().toISOString(),
      reviewNote: String(req.body.reviewNote || '').trim()
    });

    // Approving a claim marks the item as claimed and closes the other pending claims.
    if (status === 'approved' && item) {
      await repos.items.updateById(item.id, { status: 'claimed' });
      const { items: others } = await repos.claims.list({
        filter: { item: item.id, status: 'pending' },
        limit: 100
      });
      await Promise.all(
        others
          .filter((c) => c.id !== claim.id)
          .map((c) =>
            repos.claims.updateById(c.id, {
              status: 'rejected',
              reviewedBy: req.user.name,
              reviewedAt: new Date().toISOString(),
              reviewNote: 'Another claim was approved for this item.'
            })
          )
      );
    }

    return res.json({
      success: true,
      message: `Claim ${status}.`,
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

/** DELETE /api/claims/:id - withdraw my own pending claim. */
async function withdrawClaim(req, res, next) {
  try {
    const repos = getRepos();
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid claim id.' });
    }
    const claim = await repos.claims.findById(req.params.id);
    if (!claim) return res.status(404).json({ success: false, message: 'Claim not found.' });
    if (claim.claimant !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You can only withdraw your own claims.' });
    }
    if (claim.status !== 'pending') {
      return res.status(409).json({ success: false, message: 'Only pending claims can be withdrawn.' });
    }
    await repos.claims.updateById(claim.id, { status: 'withdrawn' });
    return res.json({ success: true, message: 'Claim withdrawn.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { createClaim, myClaims, receivedClaims, reviewClaim, withdrawClaim };
