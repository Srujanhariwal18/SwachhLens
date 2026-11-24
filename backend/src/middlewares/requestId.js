import { randomUUID } from 'node:crypto';
import logger from '../utils/logger.js';

/**
 * Middleware ensuring every request has a unique x-request-id header
 * and traces request initiation and completion with pino.
 */
export function requestIdMiddleware(req, res, next) {
  const reqId = req.headers['x-request-id'] || randomUUID();
  req.id = reqId;
  res.setHeader('x-request-id', reqId);

  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info({
      requestId: reqId,
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      durationMs: duration,
      userId: req.user?.id || null,
      role: req.user?.role || 'anonymous',
    }, 'HTTP request completed');
  });

  next();
}

export default requestIdMiddleware;
