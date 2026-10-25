import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  getBins,
  getBinById,
  createBin,
  updateBin,
  updateBinFillLevel,
} from '../controllers/bins.js';

const router = Router();

// Ingest endpoint allows either BIN_INGEST_API_KEY or authenticated staff
router.post('/:id/fill-level', updateBinFillLevel);

// All other endpoints require authentication
router.use(requireAuth);

router.get('/', getBins);
router.get('/:id', getBinById);
router.post('/', requireRole('supervisor', 'admin'), createBin);
router.patch('/:id', requireRole('supervisor', 'admin'), updateBin);

export default router;
