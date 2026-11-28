/**
 * Populate a repository set with the sample data.
 * Used by both the CLI seed script and the automated test / screenshot tools.
 */
const bcrypt = require('bcryptjs');
const { USERS, ITEMS, CLAIMS } = require('./data');

async function seedRepos(repos, { verbose = false } = {}) {
  const log = (msg) => verbose && console.log(msg);

  // Clean slate so the seed can be re-run safely.
  const [existingItems, existingClaims, existingUsers] = await Promise.all([
    repos.items.list({ filter: {}, limit: 1000 }),
    repos.claims.list({ filter: {}, limit: 1000 }),
    repos.users.list({ filter: {}, limit: 1000 })
  ]);
  await Promise.all(existingItems.items.map((i) => repos.items.deleteById(i.id)));
  await Promise.all(existingClaims.items.map((c) => repos.claims.deleteById(c.id)));
  await Promise.all(existingUsers.items.map((u) => repos.users.deleteById(u.id)));

  const users = [];
  for (const u of USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    const created = await repos.users.create({
      name: u.name,
      email: u.email.toLowerCase(),
      passwordHash,
      role: u.role,
      studentId: u.studentId,
      phone: u.phone,
      isActive: true
    });
    users.push(created);
    log(`[seed] user: ${u.email} (${u.role})`);
  }

  const items = [];
  for (const item of ITEMS) {
    const reporter = users[item.reporterIndex];
    const created = await repos.items.create({
      title: item.title,
      description: item.description,
      type: item.type,
      category: item.category,
      location: item.location,
      date: item.date,
      imageUrl: item.imageUrl,
      tags: item.title.toLowerCase().split(' ').filter((t) => t.length > 2).slice(0, 8),
      status: item.status,
      reporter: String(reporter.id),
      reporterName: reporter.name,
      contact: item.contact,
      claimCount: 0,
      createdAt: item.date,
      updatedAt: item.date
    });
    items.push(created);
  }
  log(`[seed] items created: ${items.length}`);

  for (const c of CLAIMS) {
    const item = items[c.itemIndex];
    const claimant = users[c.claimantIndex];
    await repos.claims.create({
      item: String(item.id),
      itemTitle: item.title,
      claimant: String(claimant.id),
      claimantName: claimant.name,
      claimantEmail: claimant.email,
      message: c.message,
      proof: c.proof,
      status: c.status,
      reviewedBy: c.status === 'pending' ? '' : users[ITEMS[c.itemIndex].reporterIndex].name,
      reviewedAt: c.status === 'pending' ? null : new Date().toISOString(),
      reviewNote: c.reviewNote,
      createdAt: new Date(new Date(item.date).getTime() + 6 * 3600 * 1000).toISOString()
    });
    await repos.items.updateById(item.id, { claimCount: (item.claimCount || 0) + 1 });
  }
  log(`[seed] claims created: ${CLAIMS.length}`);

  return { users, items };
}

module.exports = { seedRepos };
