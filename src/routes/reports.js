import { Router } from 'express';
import {
  createReport,
  getReports,
  getReportById,
  updateReportStatus,
} from '../controllers/reports.js';

const router = Router();

router.post('/', createReport);
router.get('/', getReports);
router.get('/:id', getReportById);
router.patch('/:id/status', updateReportStatus);

export default router;