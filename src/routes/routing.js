import { Router } from 'express';
import { optimizeRoute } from '../controllers/routing.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';

const router = Router();

// Route optimization requires authenticated staff (driver, supervisor, admin)
router.post(
  '/optimize',
  requireAuth,
  requireRole('driver', 'supervisor', 'admin'),
  optimizeRoute
);

export default router;
