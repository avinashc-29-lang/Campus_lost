/**
 * CLI seed script.
 *
 *   npm run seed
 *
 * Creates the administrator account, three student accounts, fourteen sample
 * item listings and five claims. Safe to run repeatedly - it clears the
 * collections first.
 */
require('dotenv').config();

const { connectDb, getRepos, getDriverName } = require('../src/data');
const { seedRepos } = require('./seedStore');
const { USERS } = require('./data');

(async () => {
  try {
    await connectDb();
    console.log(`[seed] driver: ${getDriverName()}`);

    const repos = getRepos();
    const { users, items } = await seedRepos(repos, { verbose: true });

    console.log(`\n[seed] complete - ${users.length} users, ${items.length} items.`);
    console.log('[seed] login credentials:');
    USERS.forEach((u) => console.log(`  ${u.role.padEnd(8)} ${u.email} / ${u.password}`));

    if (getDriverName() === 'mongo') {
      const mongoose = require('mongoose');
      await mongoose.disconnect();
    }
    process.exit(0);
  } catch (err) {
    console.error('[seed] failed:', err.message);
    process.exit(1);
  }
})();
