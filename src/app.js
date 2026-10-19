import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

const app = express();

// Secure HTTP headers
app.use(helmet());

// CORS configuration using environment-based allowlist
const rawOrigins = process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000';
const allowedOrigins = rawOrigins.split(',').map((origin) => origin.trim()).filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. server-to-server, curl, mobile apps)
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
  })
);

// JSON body parser with reasonable size limit
app.use(express.json({ limit: '1mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

/**
 * Mount a database readiness endpoint.
 * Accepts a checkConnection function so the route is testable without a real database.
 * @param {() => Promise<boolean>} checkConnectionFn
 */
export function mountReadiness(checkConnectionFn) {
  app.get('/ready', async (req, res) => {
    const dbReady = await checkConnectionFn();
    const status = dbReady ? 'ready' : 'unavailable';
    const httpStatus = dbReady ? 200 : 503;

    res.status(httpStatus).json({
      status,
      timestamp: new Date().toISOString(),
      checks: {
        database: dbReady ? 'connected' : 'disconnected',
      },
    });
  });
}

export default app;
