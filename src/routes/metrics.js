import { Router } from 'express';
import client from 'prom-client';

const router = Router();

// Collect default system metrics (CPU, memory, event loop lag, etc.)
client.collectDefaultMetrics({ prefix: 'waste_monitor_' });

// Custom Prometheus metrics
export const httpRequestsTotal = new client.Counter({
  name: 'waste_monitor_http_requests_total',
  help: 'Total number of HTTP requests processed',
  labelNames: ['method', 'route', 'status_code'],
});

router.get('/', async (req, res, next) => {
  try {
    const configuredToken = process.env.METRICS_TOKEN;
    if (!configuredToken) {
      return res.status(503).json({
        status: 'error',
        message: 'Metrics endpoint is unavailable until METRICS_TOKEN is configured.',
      });
    }

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!bearerToken || bearerToken !== configuredToken) {
      return res.status(401).json({
        status: 'error',
        message: 'Unauthorized: Invalid or missing METRICS_TOKEN',
      });
    }

    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } catch (err) {
    next(err);
  }
});

export default router;
