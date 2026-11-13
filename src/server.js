import 'dotenv/config';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import app, { mountReadiness } from './app.js';
import { closePool, checkConnection } from './config/database.js';
import { createShutdownHandler } from './shutdown.js';

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '0.0.0.0';
const NODE_ENV = process.env.NODE_ENV || 'development';
const SHUTDOWN_TIMEOUT_MS = Number(process.env.SHUTDOWN_TIMEOUT_MS) || 10000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const distIndex = resolve(__dirname, '../frontend/dist/index.html');

// Automatically ensure frontend build exists before running in non-test mode
if (!existsSync(distIndex) && NODE_ENV !== 'test') {
  console.log('⚡ Frontend build bundle not detected. Building frontend bundle...');
  try {
    execSync('npm run frontend:build', { stdio: 'inherit' });
    console.log('✓ Frontend build completed successfully.\n');
  } catch (buildErr) {
    console.warn('⚠️ Frontend auto-build warning:', buildErr.message);
  }
}

import { getAdminEmails } from './config/admin.js';

// Validate admin emails at startup (fails fast in production)
try {
  getAdminEmails();
} catch (adminErr) {
  console.error('Fatal startup configuration error:', adminErr.message);
  process.exit(1);
}

// Mount the database readiness endpoint
mountReadiness(checkConnection);

// Verify database connectivity at startup (non-fatal warning if unavailable)
try {
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('[YOUR_DB_PASSWORD]')) {
    console.warn('\n⚠️  Supabase DATABASE_URL is not configured in .env.');
    console.warn('   To connect to your Supabase PostgreSQL database, open .env and set your database password:');
    console.warn('   DATABASE_URL=postgresql://postgres.YOUR_PROJECT_REF:[YOUR_DB_PASSWORD]@aws-0-region.pooler.supabase.com:5432/postgres?sslmode=require\n');
  } else {
    const dbReady = await checkConnection();
    if (dbReady) {
      console.log('Database connection verified.');
    } else {
      console.warn('Warning: Database is not reachable. The server will start, but /ready will report unavailable.');
    }
  }
} catch (err) {
  console.warn('Warning: Database connectivity check failed:', err.message);
}

const server = app.listen(PORT, HOST, () => {
  console.log('\x1b[32m%s\x1b[0m', '=====================================================');
  console.log('\x1b[32m%s\x1b[0m', '  CleanCity - Public Waste Monitoring System');
  console.log('\x1b[32m%s\x1b[0m', '  Unified Full-Stack Application Running');
  console.log('\x1b[32m%s\x1b[0m', '=====================================================');
  console.log(`  → Complete Application: http://localhost:${PORT}`);
  console.log(`  → Public Civic Portal:  http://localhost:${PORT}/`);
  console.log(`  → Report Waste Issue:   http://localhost:${PORT}/report`);
  console.log(`  → Track Complaint:      http://localhost:${PORT}/track`);
  console.log(`  → Smart IoT Waste Bins: http://localhost:${PORT}/bins`);
  console.log(`  → Live Incident Feed:   http://localhost:${PORT}/feed`);
  console.log(`  → Waste Categories:     http://localhost:${PORT}/categories`);
  console.log(`  → REST API Base:        http://localhost:${PORT}/api/v1\n`);
});

// Configure robust TCP keep-alive and headers timeouts to prevent socket race drops with proxies
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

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
