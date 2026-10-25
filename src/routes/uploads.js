import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimiter.js';
import { getPresignedUploadUrl, getSignedReadUrl } from '../controllers/uploads.js';

const router = Router();

// Rate limiter for upload operations (30 req/min)
const uploadsLimiter = createRateLimiter({
  windowMs: 60000,
  max: 30,
  keyPrefix: 'uploads',
  message: 'Too many upload requests. Please wait a moment.',
});

router.use(requireAuth);
router.use(uploadsLimiter);

router.post('/presigned-url', getPresignedUploadUrl);
router.get('/signed-read-url', getSignedReadUrl);

export default router;
