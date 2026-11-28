/**
 * Application entry point.
 * Loads environment variables, connects to the database and starts the
 * Express HTTP server.
 */
require('dotenv').config();

const app = require('./src/app');
const { connectDb, getDriverName } = require('./src/data');

const PORT = process.env.PORT || 4000;

(async () => {
  try {
    await connectDb();
    console.log(`[db] connected using driver: ${getDriverName()}`);

    const server = app.listen(PORT, () => {
      console.log(`[server] Campus Lost and Found Portal running on http://localhost:${PORT}`);
      console.log(`[server] API base URL: http://localhost:${PORT}/api`);
    });

    // Graceful shutdown so the port is released on restart.
    const shutdown = (signal) => {
      console.log(`\n[server] ${signal} received, closing server...`);
      server.close(() => process.exit(0));
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[server] failed to start:', err.message);
    process.exit(1);
  }
})();
