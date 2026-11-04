import { Router } from 'express';
import {
  createReport,
  getReports,
  getReportById,
  exportReportsCsv,
  updateReportStatus,
  getCurrentProfile,
  syncProfile,
} from '../controllers/reports.js';

const router = Router();

router.get('/me', getCurrentProfile);
router.post('/sync-profile', syncProfile);
router.get('/export/csv', exportReportsCsv);
router.post('/', createReport);
router.get('/', getReports);
router.get('/:id', getReportById);
router.patch('/:id/status', updateReportStatus);

export default router;
