import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  getPendingVerifications,
  approveVerification,
  rejectVerification,
} from '../controllers/verification.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/pending', getPendingVerifications);
router.patch('/:recordId/approve', approveVerification);
router.patch('/:recordId/reject', rejectVerification);

export default router;
