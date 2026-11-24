/**
 * src/middlewares/rateLimiter.js
 *
 * Resilient rate limiting middleware with optional Redis backing and in-memory fallback.
 * Keys limits by authenticated user ID when present, falling back to client IP.
 *
 * Features:
 * - Configurable window duration and maximum request thresholds.
 * - Key limits by req.user.id when authenticated, IP otherwise.
 * - Standard HTTP 429 Too Many Requests response with Retry-After header.
 * - Optional Redis/Upstash backend via REDIS_URL with graceful fallback to in-memory Map.
 * - Can be bypassed or reset during testing via resetRateLimits() or RATE_LIMIT_DISABLED=true.
 */

import Redis from 'ioredis';

// In-memory store fallback: Map<string, { count: number, resetTime: number }>
const inMemoryHits = new Map();

let redisClient = null;
let redisAvailable = false;

if (process.env.REDIS_URL) {
  try {
    redisClient = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      lazyConnect: true,
      enableOfflineQueue: false,
    });

    redisClient.on('connect', () => {
      redisAvailable = true;
    });

    redisClient.on('error', (_err) => {
      redisAvailable = false;
    });

    redisClient.connect().catch(() => {
      redisAvailable = false;
    });
  } catch {
    redisAvailable = false;
  }
}

// Periodic cleanup of in-memory records every 60 seconds
let cleanupInterval = null;

function ensureCleanup() {
  if (!cleanupInterval && typeof setInterval !== 'undefined') {
    cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [key, record] of inMemoryHits.entries()) {
        if (record.resetTime <= now) {
          inMemoryHits.delete(key);
        }
      }
    }, 60000);
    if (cleanupInterval && typeof cleanupInterval.unref === 'function') {
      cleanupInterval.unref();
    }
  }
}

/**
 * Reset all recorded rate limit hits. Useful for test isolation.
 */
export async function resetRateLimits() {
  inMemoryHits.clear();
  if (redisClient && redisAvailable) {
    try {
      const keys = await redisClient.keys('rl:*');
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } catch {
      // Ignore redis reset errors in tests
    }
  }
}

/**
 * Create a rate limiting middleware.
 *
 * @param {object} [options]
 * @param {number} [options.windowMs=60000] - Window duration in milliseconds (default: 1 minute).
 * @param {number} [options.max=100] - Maximum requests permitted within windowMs.
 * @param {string} [options.message='Too many requests, please try again later.'] - Custom error message.
 * @param {string} [options.keyPrefix='rl'] - Key prefix to separate limits for distinct routes.
 * @param {boolean} [options.enforceInTest=false] - Force limit enforcement in test environments.
 * @returns {import('express').RequestHandler}
 */
export function createRateLimiter(options = {}) {
  const windowMs = options.windowMs || 60000;
  const max = typeof options.max === 'number' ? options.max : 100;
  const message = options.message || 'Too many requests, please try again later.';
  const keyPrefix = options.keyPrefix || 'rl';

  ensureCleanup();

  return async (req, res, next) => {
    if (process.env.RATE_LIMIT_DISABLED === 'true') {
      return next();
    }

    const effectiveMax =
      process.env.NODE_ENV === 'test' && !options.enforceInTest ? Math.max(max, 5000) : max;

    // Key by user ID when authenticated, client IP otherwise
    const identifier = req.user?.id
      ? `user:${req.user.id}`
      : req.ip || req.socket?.remoteAddress || '127.0.0.1';
    const key = `${keyPrefix}:${identifier}`;
    const now = Date.now();

    let count = 1;
    let resetSeconds = Math.ceil(windowMs / 1000);

    let usedRedis = false;
    if (redisClient && redisAvailable) {
      try {
        const fullKey = `rl:${key}`;
        const current = await redisClient.incr(fullKey);
        count = current;
        if (current === 1) {
          await redisClient.pexpire(fullKey, windowMs);
        } else {
          const ttlMs = await redisClient.pttl(fullKey);
          if (ttlMs > 0) {
            resetSeconds = Math.ceil(ttlMs / 1000);
          }
        }
        usedRedis = true;
      } catch {
        usedRedis = false;
      }
    }

    if (!usedRedis) {
      let record = inMemoryHits.get(key);
      if (!record || record.resetTime <= now) {
        record = {
          count: 1,
          resetTime: now + windowMs,
        };
        inMemoryHits.set(key, record);
      } else {
        record.count += 1;
      }
      count = record.count;
      resetSeconds = Math.max(1, Math.ceil((record.resetTime - now) / 1000));
    }

    const remaining = Math.max(0, effectiveMax - count);

    res.setHeader('RateLimit-Limit', effectiveMax);
    res.setHeader('RateLimit-Remaining', remaining);
    res.setHeader('RateLimit-Reset', resetSeconds);

    if (count > effectiveMax) {
      res.setHeader('Retry-After', resetSeconds);
      return res.status(429).json({
        status: 'error',
        message,
        retryAfter: resetSeconds,
      });
    }

    next();
  };
}
