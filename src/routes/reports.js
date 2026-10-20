import { Router } from 'express';
import { createReport, getReports, getReportById } from '../controllers/reports.js';

const router = Router();

router.post('/', createReport);
router.get('/', getReports);
router.get('/:id', getReportById);

export default router;