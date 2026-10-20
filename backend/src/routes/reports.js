import { Router } from 'express';
import {
  createReport,
  getReports,
  getReportById,
  updateReportStatus,
  getCurrentProfile,
  syncProfile,
} from '../controllers/reports.js';

const router = Router();

router.get('/me', getCurrentProfile);
router.post('/sync-profile', syncProfile);
router.post('/', createReport);
router.get('/', getReports);
router.get('/:id', getReportById);
router.patch('/:id/status', updateReportStatus);

export default router;
