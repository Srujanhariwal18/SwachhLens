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

// Public read access for smart bins (IoT telemetry)
router.get('/', getBins);
router.get('/:id', getBinById);

// Staff-only write endpoints require authentication
router.use(requireAuth);

router.post('/', requireRole('supervisor', 'admin'), createBin);
router.patch('/:id', requireRole('supervisor', 'admin'), updateBin);

export default router;
