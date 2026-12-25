import { Router, raw } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimiter.js';
import { optimizeWaypoints } from '../services/routing.js';
const router = Router();
const number = (max) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() ? Number(v) : v),
    z.number().min(-max).max(max),
  );
const point = z.object({ latitude: number(90), longitude: number(180) }).passthrough();
const route = z.object({ start_location: point.nullish(), waypoints: z.array(point).min(1).max(100) });
router.post('/routes/optimize', requireAuth, (req, res) => {
  const input = route.safeParse(req.body);
  if (!input.success)
    return res.status(400).json({ message: 'Provide 1–100 stops with valid GPS coordinates.' });
  res.json({
    status: 'success',
    data: optimizeWaypoints(input.data.start_location, input.data.waypoints),
  });
});
const images = raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb', inflate: false });
const predictions = z
  .array(z.object({ label: z.string().trim().min(1).max(120), score: z.number().min(0).max(1) }))
  .min(1);
router.post(
  '/ai/classify-waste',
  requireAuth,
  createRateLimiter({ windowMs: 60000, max: 8, keyPrefix: 'vision' }),
  images,
  async (req, res) => {
    const image = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(
          typeof req.body?.image_base64 === 'string'
            ? req.body.image_base64.replace(/^data:image\/(jpeg|png|webp);base64,/, '')
            : '',
          'base64',
        );
    const magic = image.subarray(0, 12).toString('hex');
    const mime = magic.startsWith('ffd8ff')
      ? 'image/jpeg'
      : magic.startsWith('89504e470d0a1a0a')
        ? 'image/png'
        : /^52494646.{8}57454250/.test(magic)
          ? 'image/webp'
          : null;
    if (!mime) return res.status(400).json({ message: 'Upload a JPEG, PNG or WebP image.' });
    const { WASTE_MODEL_URL: url, WASTE_MODEL_TOKEN: token } = process.env;
    if (!url?.startsWith('https://'))
      return res
        .status(503)
        .json({ message: 'Server classification is not configured. Use on-device analysis.' });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': mime, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: image,
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error();
      const results = predictions.parse(await response.json()).sort((a, b) => b.score - a.score);
      const best = results[0];
      res.json({
        status: 'success',
        data: {
          category: best.score < 0.5 ? null : best.label,
          confidence: best.score,
          suggestions: results.slice(0, 3),
        },
      });
    } catch {
      res.status(502).json({ message: 'Image analysis unavailable.' });
    }
  },
);
export default router;
