/**
 * Runs the Postman collection with Newman against the application.
 *
 *   node tools/run-postman.js
 *
 * The app is booted in-process on a free port against the in-memory driver with
 * the full sample data set, so the suite needs no MongoDB instance and can be
 * executed in CI. Reports are written to postman/reports/.
 */
process.env.DB_DRIVER = process.env.DB_DRIVER || 'memory';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'postman-run-secret';
process.env.NODE_ENV = 'test';

const path = require('path');
const fs = require('fs');
const newman = require('newman');

const { connectDb, getRepos } = require('../src/data');
const { seedRepos } = require('../seed/seedStore');
const app = require('../src/app');

const COLLECTION = path.join(__dirname, '..', 'postman', 'Campus_Lost_and_Found.postman_collection.json');
const ENVIRONMENT = path.join(__dirname, '..', 'postman', 'Campus_Lost_and_Found.postman_environment.json');
const REPORT_DIR = path.join(__dirname, '..', 'postman', 'reports');

(async () => {
  fs.mkdirSync(REPORT_DIR, { recursive: true });

  await connectDb();
  await seedRepos(getRepos());

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`[newman] running collection against ${baseUrl}`);

  const environment = JSON.parse(fs.readFileSync(ENVIRONMENT, 'utf8'));
  environment.values = environment.values.map((v) => (v.key === 'baseUrl' ? { ...v, value: baseUrl } : v));

  newman.run(
    {
      collection: COLLECTION,
      environment,
      reporters: ['cli', 'json', 'htmlextra'],
      reporter: {
        json: { export: path.join(REPORT_DIR, 'newman-report.json') },
        htmlextra: {
          export: path.join(REPORT_DIR, 'newman-report.html'),
          title: 'Campus Lost and Found Portal - API test run',
          darkTheme: false
        }
      },
      timeoutRequest: 15000
    },
    (err, summary) => {
      server.close();
      if (err) {
        console.error('[newman] run failed:', err);
        process.exit(1);
      }

      const stats = summary.run.stats;
      console.log('\n================ NEWMAN SUMMARY ================');
      console.log(`requests : ${stats.requests.total}`);
      console.log(`assertions: ${stats.assertions.total}`);
      console.log(`failed   : ${stats.assertions.failed}`);
      console.log(`duration : ${Math.round(summary.run.timings.completed - summary.run.timings.started)} ms`);
      console.log(`reports  : ${REPORT_DIR}`);
      console.log('================================================');

      process.exit(stats.assertions.failed > 0 ? 1 : 0);
    }
  );
})();
