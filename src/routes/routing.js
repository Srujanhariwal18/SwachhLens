import { Router } from 'express';
import { optimizeRoute } from '../controllers/routing.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';

const router = Router();

// Route optimization is an administrator operation.
router.post(
  '/optimize',
  requireAuth,
  requireRole('admin'),
  optimizeRoute
);

export default router;
