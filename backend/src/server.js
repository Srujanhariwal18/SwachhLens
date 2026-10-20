import 'dotenv/config';
import app, { mountReadiness } from './app.js';
import { closePool, checkConnection } from './config/database.js';
import { createShutdownHandler } from './shutdown.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const NODE_ENV = process.env.NODE_ENV || 'development';
const SHUTDOWN_TIMEOUT_MS = Number(process.env.SHUTDOWN_TIMEOUT_MS) || 10000;

// Mount the database readiness endpoint
mountReadiness(checkConnection);

// Verify database connectivity at startup (non-fatal warning if unavailable)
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

const server = app.listen(PORT, HOST, () => {
  console.log(`Server listening on ${HOST}:${PORT} [${NODE_ENV}]`);
});

server.on('error', (error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});

const shutdown = createShutdownHandler(server, closePool, {
  timeoutMs: SHUTDOWN_TIMEOUT_MS,
});

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default server;
