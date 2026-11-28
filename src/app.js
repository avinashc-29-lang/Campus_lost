/**
 * Express application wiring: security middleware, static assets, REST routes
 * and centralised error handling.
 */
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const claimRoutes = require('./routes/claims');
const adminRoutes = require('./routes/admin');
const dashboardRoutes = require('./routes/dashboard');
const uploadRoutes = require('./routes/uploads');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

/* ---------------------------- security ---------------------------- */
app.use(
  helmet({
    contentSecurityPolicy: false, // the client uses inline event handlers in a few places
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || true,
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

/* ---------------------------- parsers ----------------------------- */
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

/* --------------------------- static files ------------------------- */
const CLIENT_DIR = path.join(__dirname, '..', 'client');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

app.use(express.static(CLIENT_DIR, { extensions: ['html'] }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d' }));

/* ------------------------------ API ------------------------------- */
app.get('/api/health', (req, res) =>
  res.json({
    success: true,
    service: 'Campus Lost and Found Portal API',
    version: '1.0.0',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/uploads', uploadRoutes);

/* ---------------------------- fallbacks --------------------------- */
app.use('/api', notFound);

// Any other GET renders the single-page style shell (client pages are plain HTML).
app.get('*', (req, res, next) => {
  if (req.method !== 'GET') return next();
  return res.sendFile(path.join(CLIENT_DIR, 'index.html'));
});

app.use(errorHandler);

module.exports = app;
