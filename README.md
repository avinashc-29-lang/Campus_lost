# Campus Lost and Found Portal

A responsive, database-driven full-stack web application that helps Sai University students report lost
belongings, list items they have found, search every listing on campus and track claims until an item is
recovered.

**Individual project** — Web Technology and Internet Programming (B.Tech CSE), School of Computing and
Data Science, Sai University.

| | |
|---|---|
| **Student** | Chenna Reddy gari Manoj Reddy |
| **Maximum marks** | 20 |
| **Deadline** | 30 November 2026 |
| **Custom feature** | Duplicate-item alerts (with a supporting date-sorting filter) |

---

## 1. What the application does

| Requirement (project brief) | Where it lives |
|---|---|
| Home page with recent items + search | `client/index.html`, `client/js/home.js` |
| Registration, login, logout, protected access | `client/login.html`, `client/register.html`, `src/routes/auth.js` |
| Lost / found report form (name, category, description, location, date, image) | `client/report.html`, `client/js/report.js` |
| Keyword search and filters (category, location, listing type) | `GET /api/items`, `src/data/query.js` |
| Claim submission, review, approve / reject, status updates | `src/controllers/claimController.js` |
| Student dashboard (own listings, own claims, claims received) | `client/dashboard.html`, `src/controllers/dashboardController.js` |
| Admin dashboard (listings, claims, item status, statistics) | `client/admin.html`, `src/controllers/adminController.js` |
| Duplicate-item alerts (custom feature) | `src/utils/duplicate.js`, `POST /api/items` |
| 14 sample item records | `seed/data.js`, `npm run seed` |
| Postman testing evidence (40 requests / 88 assertions) | `postman/`, `postman/reports/` |

## 2. Technology stack

- **Frontend** — HTML5 (semantic elements, native form validation), CSS3 (custom properties, flexbox,
  CSS grid, media queries), JavaScript ES6+ modules, Fetch API, `async`/`await`.
- **Backend** — Node.js, Express 4, layered structure (routes → controllers → data layer), custom
  middleware for authentication, authorisation, validation and error handling.
- **Database** — MongoDB with Mongoose ODM (Users, Items, Claims collections with indexes).
- **Authentication** — JWT (7-day expiry) with bcrypt password hashing, role-based access control
  (`student` / `admin`).
- **API testing** — Postman collection + environment, executed with Newman (HTML/JSON reports included).
- **Version control** — Git / GitHub.
- **Deployment** — Render (Node web service) with MongoDB Atlas, see §7.

## 3. Project structure

```
campus-lost-and-found/
├── server.js                  # entry point: connect DB, start HTTP server
├── src/
│   ├── app.js                 # Express wiring: security, static, routes, errors
│   ├── controllers/           # request handlers (auth, items, claims, dashboard, admin)
│   ├── routes/                # route tables + express-validator rules
│   ├── middleware/            # authenticate, requireAdmin, validate, error handler
│   ├── data/
│   │   ├── index.js           # driver selection (mongo | memory)
│   │   ├── query.js           # shared Mongo-style filter builder + sort
│   │   ├── mongo/             # Mongoose models + repository implementation
│   │   └── memory/            # in-memory driver used by the automated tests
│   └── utils/                 # JWT helpers, domain constants, duplicate detection
├── client/                    # static frontend served by Express
│   ├── index.html  login.html  register.html  report.html
│   ├── item.html   dashboard.html  admin.html
│   ├── css/style.css
│   ├── js/  (api.js, ui.js, constants.js + one module per page)
│   └── img/items/  (category artwork)
├── seed/                      # sample data + seed script
├── postman/                   # collection, environment, Newman reports
├── tools/                     # run-postman.js, screenshots.js
├── docs/                      # project report + screenshots
└── uploads/                   # uploaded item photos (runtime)
```

## 4. Running the project locally

### 4.1 Prerequisites

- Node.js 18 or newer
- A MongoDB instance: MongoDB Atlas (free tier) or a local `mongod`

### 4.2 Steps

```bash
git clone <your-repository-url> campus-lost-and-found
cd campus-lost-and-found
npm install

cp .env.example .env          # then edit MONGODB_URI and JWT_SECRET
npm run seed                  # creates 4 users, 14 listings and 5 claims
npm start                     # http://localhost:4000
```

`npm run dev` starts the same server with nodemon for development.

### 4.3 Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default `4000`) |
| `MONGODB_URI` | MongoDB connection string (required when `DB_DRIVER=mongo`) |
| `DB_DRIVER` | `mongo` (default, the application database) or `memory` (test runner only) |
| `JWT_SECRET` | Secret used to sign JWTs — use a long random string |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credentials created by the seed script |
| `CLIENT_ORIGIN` | Allowed CORS origin when the frontend is hosted separately |

### 4.4 Seeded accounts

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@saiuniversity.edu.in` | `Admin@12345` |
| Student | `manoj@saiuniversity.edu.in` | `Student@123` |
| Student | `ananya@saiuniversity.edu.in` | `Student@123` |
| Student | `rohit@saiuniversity.edu.in` | `Student@123` |

## 5. REST API

All responses are JSON with a `success` boolean. Protected routes expect
`Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Service health and uptime |
| POST | `/api/auth/register` | Public | Create a student account |
| POST | `/api/auth/login` | Public | Obtain a JWT |
| POST | `/api/auth/logout` | Public | End the session (client discards the JWT) |
| GET | `/api/auth/me` | Authenticated | Current user profile |
| PATCH | `/api/auth/me` | Authenticated | Update profile / password |
| GET | `/api/items` | Public | Search, filter, sort and paginate listings |
| GET | `/api/items/meta` | Public | Categories, locations and counts |
| GET | `/api/items/:id` | Public | One listing (+ claims visible to the caller) |
| GET | `/api/items/:id/similar` | Public | Duplicate-alert preview for a listing |
| POST | `/api/items` | Authenticated | Report a lost / found item (returns `duplicateAlerts`) |
| PUT / PATCH | `/api/items/:id` | Owner or admin | Update a listing |
| DELETE | `/api/items/:id` | Owner or admin | Delete a listing and its claims |
| POST | `/api/items/:id/claims` | Authenticated | Submit a claim |
| GET | `/api/claims/mine` | Authenticated | Claims I submitted |
| GET | `/api/claims/received` | Authenticated | Claims on my listings |
| PATCH | `/api/claims/:id` | Item owner or admin | Approve / reject a claim |
| DELETE | `/api/claims/:id` | Claimant | Withdraw a pending claim |
| GET | `/api/dashboard/summary` | Authenticated | Student dashboard statistics and charts |
| GET | `/api/admin/stats` | Admin | Portal statistics and breakdowns |
| GET | `/api/admin/users` | Admin | Registered accounts |
| GET | `/api/admin/claims` | Admin | All claims (optional `?status=`) |
| PATCH | `/api/admin/items/:id/status` | Admin | Move a listing between statuses |
| POST | `/api/uploads` | Authenticated | Multipart image upload (max 2 MB) |

### Query parameters for `GET /api/items`

`q`, `type` (`lost`/`found`/`all`), `category`, `location`, `status`, `sort`
(`date_desc`, `date_asc`, `oldest`, `title_asc`), `page`, `limit`.

### Example

```bash
curl "http://localhost:4000/api/items?q=laptop&category=Electronics&sort=date_asc"
```

## 6. Testing

### 6.1 Postman

Import both files into Postman and run the collection with the environment:

- `postman/Campus_Lost_and_Found.postman_collection.json`
- `postman/Campus_Lost_and_Found.postman_environment.json`

The collection contains **40 requests / 88 assertions** covering successful requests, validation
failures, missing and tampered tokens, role-based restrictions, item retrieval and updates, claim
submission and review, the duplicate-alert custom feature and deletion.

### 6.2 Headless run (Newman)

```bash
node tools/run-postman.js      # boots the app, seeds data, runs the collection
```

Reports are written to `postman/reports/newman-report.html` and `.json`. Latest result: **40 requests,
88 assertions, 0 failures**.

### 6.3 How the automated run works without MongoDB

The data layer has two interchangeable drivers (`src/data/index.js`):

- `DB_DRIVER=mongo` — **the application driver**, Mongoose against MongoDB.
- `DB_DRIVER=memory` — an in-memory implementation of the same repository interface, used only by
  `tools/run-postman.js` and `tools/screenshots.js` so the suite runs on any machine or CI agent with no
  database service. The request handlers, middleware and validation are identical in both modes.

## 7. Deployment

The application is a single Node process that serves both the API and the static frontend, so it deploys
as one web service.

### 7.1 MongoDB Atlas

1. Create a free M0 cluster, a database user and allow access from `0.0.0.0/0` (or your host's egress IPs).
2. Copy the connection string (`mongodb+srv://...`) — this is `MONGODB_URI`.

### 7.2 Render (recommended)

1. Push the repository to GitHub.
2. On Render: **New → Web Service**, connect the repository.
3. Build command `npm install`, start command `npm start`.
4. Add environment variables: `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`,
   `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
5. After the first deploy, run the seed once from the Render shell: `npm run seed`.
6. Note the public URL (`https://<service>.onrender.com`) — this is the deployed application link.

Alternatives: Railway, Cyclic or an AWS EC2 instance with PM2 and Nginx. If the frontend is hosted
separately (Netlify / Vercel), set `CLIENT_ORIGIN` to that origin.

### 7.3 Deployment notes

- Uploaded photos are written to `uploads/`. On hosts with an ephemeral filesystem (Render free tier)
  they disappear on redeploy — for production, swap `src/routes/uploads.js` for Cloudinary or S3.
- Set `NODE_ENV=production` so Express disables stack traces in responses.

## 8. Security measures

- Passwords hashed with bcrypt (10 salt rounds); hashes never leave the server.
- JWT signed with `JWT_SECRET`, 7-day expiry, verified on every protected request.
- Role-based access control (`requireAdmin`) and per-resource ownership checks on items and claims.
- Input validation on every write route with `express-validator`; Mongo query injection prevented by
  typed schemas and escaped regexes.
- `helmet` security headers, rate limiting on `/api/auth/*` (40 requests / 15 minutes / IP),
  `cors` restricted to the configured origin, 2 MB upload limit with MIME-type filtering.
- Uniform "invalid email or password" response to prevent account enumeration; JSON 404 for unknown
  API routes; centralised error handler that never leaks stack traces in production.

## 9. Custom feature — duplicate-item alerts

When a student submits a report, `POST /api/items` compares it with existing listings and returns a
`duplicateAlerts` array. The score combines title-token similarity (Jaccard overlap with prefix matching),
category, location, date proximity (≤ 30 days) and opposite listing type:

```
score = 0.50·titleSimilarity + 0.20·sameCategory + 0.15·sameLocation
      + 0.10·closeInTime + 0.05·oppositeType
```

Listings scoring ≥ 0.55 are returned (top 3) with their `matchScore`; the report page shows them as
"Possible match found" cards so the student can claim the item immediately instead of waiting. The same
logic is exposed as `GET /api/items/:id/similar`.

Supporting feature: every listing list can be sorted by date (`sort=date_desc` / `date_asc`), which is the
default ordering on the home page.

## 10. Documentation

- `docs/Campus_Lost_and_Found_Project_Report.docx` — full project report, 59 pages (also as PDF)
- `docs/figures/` — architecture, data-model and claim-lifecycle diagrams
- `docs/screenshots/` — 13 interface screenshots plus the Newman report, used in the report
- `postman/reports/newman-report.html` — API testing evidence (open in a browser)

To regenerate the report after changing the code: `npm i -D docx`, then `node docs/build-report.js`, convert with
`soffice --headless --convert-to pdf docs/Campus_Lost_and_Found_Project_Report.docx`.

## 11. AI-use disclosure

Generative AI assistance was used while building this project for scaffolding boilerplate, drafting CSS
and reviewing error messages. Every module was read, executed and tested by the author, who can explain
any part of the code and modify it during the viva. See §11 of the project report for details.

## 12. Licence

MIT — free to reuse for academic purposes with attribution.
