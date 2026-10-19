import 'dotenv/config';
import app, { mountReadiness } from './app.js';
import { pool, checkConnection } from './config/database.js';

const PORT = Number(process.env.PORT) || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Mount the database readiness endpoint
mountReadiness(checkConnection);

// Verify database connectivity at startup (non-fatal)
try {
  const dbReady = await checkConnection();
  if (dbReady) {
    console.log('Database connection verified.');
  } else {
    console.warn('Warning: Database is not reachable. The server will start, but /ready will report unavailable.');
  }
} catch (err) {
  console.warn('Warning: Database connectivity check failed:', err.message);
}

const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT} [${NODE_ENV}]`);
});

server.on('error', (error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});

// Graceful shutdown: close the database pool when the process is terminated.
async function shutdown(signal) {
  console.log(`${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    try {
      await pool.end();
      console.log('Database pool closed.');
    } catch (err) {
      console.error('Error closing database pool:', err.message);
    }
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default server;
