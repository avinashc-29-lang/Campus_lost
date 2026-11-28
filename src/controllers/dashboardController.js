const { getRepos } = require('../data');

/** GET /api/dashboard/summary - everything the student dashboard needs. */
async function summary(req, res, next) {
  try {
    const repos = getRepos();
    const userId = req.user.id;

    const [myItemsRes, myClaimsRes] = await Promise.all([
      repos.items.list({ filter: { reporter: userId }, sort: { createdAt: -1 }, limit: 100 }),
      repos.claims.list({ filter: { claimant: userId }, sort: { createdAt: -1 }, limit: 100 })
    ]);

    const myItems = myItemsRes.items;
    const myClaims = myClaimsRes.items;

    // Claims received on my listings.
    const receivedAll = await Promise.all(
      myItems.map((item) => repos.claims.list({ filter: { item: item.id }, limit: 50 }))
    );
    const received = receivedAll.flatMap((r) => r.items);

    const tally = (rows, field) =>
      rows.reduce((acc, row) => {
        acc[row[field]] = (acc[row[field]] || 0) + 1;
        return acc;
      }, {});

    return res.json({
      success: true,
      data: {
        user: req.user,
        stats: {
          myListings: myItems.length,
          openListings: myItems.filter((i) => i.status === 'open').length,
          returnedListings: myItems.filter((i) => i.status === 'returned').length,
          myClaims: myClaims.length,
          pendingClaimsReceived: received.filter((c) => c.status === 'pending').length
        },
        charts: {
          listingStatus: tally(myItems, 'status'),
          listingCategory: tally(myItems, 'category'),
          claimStatus: tally(myClaims, 'status')
        },
        myListings: myItems.slice(0, 12),
        myClaims: myClaims.slice(0, 12),
        receivedClaims: received.slice(0, 12)
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { summary };
