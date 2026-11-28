/**
 * Data access entry point.
 *
 * DB_DRIVER=mongo  -> MongoDB through Mongoose (default, used by the app)
 * DB_DRIVER=memory -> in-memory store, used only by the automated test suite
 */
let repos = null;
let driverName = 'uninitialised';

async function connectDb() {
  const driver = (process.env.DB_DRIVER || 'mongo').toLowerCase();

  if (driver === 'memory') {
    repos = require('./memory');
    driverName = 'memory';
    return repos;
  }

  const mongoose = require('mongoose');
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and add your connection string.');

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log(`[db] MongoDB connection established: ${mongoose.connection.host}/${mongoose.connection.name}`);

  repos = require('./mongo');
  driverName = 'mongo';
  return repos;
}

function getRepos() {
  if (!repos) throw new Error('Database not initialised. Call connectDb() first.');
  return repos;
}

function getDriverName() {
  return driverName;
}

module.exports = { connectDb, getRepos, getDriverName };
