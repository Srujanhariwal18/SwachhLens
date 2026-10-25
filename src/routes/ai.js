import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimiter.js';
import { classifyWasteImage } from '../controllers/ai.js';

const router = Router();

// Rate limit AI classification requests (20 req/min)
const aiRateLimiter = createRateLimiter({
  windowMs: 60000,
  max: 20,
  keyPrefix: 'ai_classify',
  message: 'Too many classification requests. Please wait a moment.',
});

router.use(requireAuth);
router.use(aiRateLimiter);

router.post('/classify-waste', classifyWasteImage);

export default router;
