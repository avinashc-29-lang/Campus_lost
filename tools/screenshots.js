/**
 * Capture the screenshots used in the project report.
 *
 * Boots the application on an ephemeral port against the in-memory driver with
 * the full sample data set, drives it with headless Chromium and writes PNGs
 * into docs/screenshots/.
 *
 * Usage: node tools/screenshots.js
 */
process.env.DB_DRIVER = process.env.DB_DRIVER || 'memory';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'screenshot-secret';
process.env.NODE_ENV = 'test';

const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const { connectDb, getRepos } = require('../src/data');
const { seedRepos } = require('../seed/seedStore');
const app = require('../src/app');

const OUT_DIR = path.join(__dirname, '..', 'docs', 'screenshots');
const CHROME = process.env.CHROME_PATH || '/usr/local/bin/chromium';

const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };
const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name, { fullPage = false } = {}) {
  await wait(700);
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`), fullPage });
  console.log(`  saved ${name}.png`);
}

async function login(page, base, email, password) {
  await page.goto(`${base}/login.html`, { waitUntil: 'networkidle0' });
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => null),
    page.click('#submit-btn')
  ]);
  await wait(900);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  await connectDb();
  const repos = getRepos();
  const { items } = await seedRepos(repos);

  const server = app.listen(0);
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  console.log(`[shots] app running on ${base}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none']
  });

  const page = await browser.newPage();
  await page.setViewport(DESKTOP);

  // 1. Home page
  await page.goto(`${base}/index.html`, { waitUntil: 'networkidle0' });
  await shot(page, '01-home-page');

  // 2. Search + filter result
  await page.goto(`${base}/index.html?q=laptop&type=all&category=all`, { waitUntil: 'networkidle0' });
  await shot(page, '02-search-results');

  // 3. Login page
  await page.goto(`${base}/login.html`, { waitUntil: 'networkidle0' });
  await shot(page, '03-login-page');

  // 4. Registration page
  await page.goto(`${base}/register.html`, { waitUntil: 'networkidle0' });
  await shot(page, '04-register-page');

  // 5. Student dashboard
  await login(page, base, 'manoj@saiuniversity.edu.in', 'Student@123');
  await shot(page, '05-student-dashboard', { fullPage: true });

  // 6. Claims received tab
  await page.evaluate(() => {
    const tab = document.querySelector('.tab[data-tab="received"]');
    if (tab) tab.click();
  });
  await shot(page, '06-claims-received');

  // 7. Report item form
  await page.goto(`${base}/report.html`, { waitUntil: 'networkidle0' });
  await page.type('#title', 'Black Dell Inspiron Laptop');
  await page.select('#category', 'Electronics');
  await page.select('#location', 'Main Library');
  await page.type('#description', 'Black Dell Inspiron laptop with a university sticker on the lid and a grey sleeve.');
  await shot(page, '07-report-item-form');

  // 8. Duplicate-alert custom feature
  await page.click('#submit-btn');
  await page.waitForSelector('#duplicate-slot .alert-warn', { timeout: 15000 }).catch(() => null);
  await wait(600);
  await shot(page, '08-duplicate-alert', { fullPage: true });

  // Remove the listing created above so later screenshots show the seeded data.
  await page.evaluate(async () => {
    const token = localStorage.getItem('lf_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch('/api/items?limit=1&sort=date_desc');
    const json = await res.json();
    if (json.data && json.data.length) {
      await fetch(`/api/items/${json.data[0].id}`, { method: 'DELETE', headers });
    }
  });
  await wait(400);

  // 9. Item detail with claim form
  const claimItem = items.find((i) => i.title === 'Student ID Card - SAI2023CS1042') || items[0];
  await page.goto(`${base}/item.html?id=${claimItem.id}`, { waitUntil: 'networkidle0' });
  await shot(page, '09-item-detail', { fullPage: true });

  // 10. Mobile home page (responsive evidence)
  await page.setViewport(MOBILE);
  await page.goto(`${base}/index.html`, { waitUntil: 'networkidle0' });
  await shot(page, '10-mobile-home');

  // 11. Admin dashboard (separate session)
  await page.setViewport(DESKTOP);
  const adminPage = await browser.newPage();
  await adminPage.setViewport(DESKTOP);
  await login(adminPage, base, 'admin@saiuniversity.edu.in', 'Admin@12345');
  await adminPage.goto(`${base}/admin.html`, { waitUntil: 'networkidle0' });
  await shot(adminPage, '11-admin-dashboard', { fullPage: true });

  const openTab = async (name) => {
    await adminPage.evaluate((tabName) => {
      const tab = document.querySelector(`.tab[data-tab="${tabName}"]`);
      if (tab) tab.click();
    }, name);
    await wait(1100);
    await adminPage.evaluate(() => {
      const panel = document.getElementById('tab-panel');
      if (panel) panel.scrollIntoView({ block: 'center' });
    });
    await wait(500);
  };

  await openTab('claims');
  await shot(adminPage, '12-admin-claims');

  await openTab('users');
  await shot(adminPage, '13-admin-users');

  await browser.close();
  server.close();
  console.log(`[shots] done -> ${OUT_DIR}`);
  process.exit(0);
})().catch((err) => {
  console.error('[shots] failed:', err);
  process.exit(1);
});
