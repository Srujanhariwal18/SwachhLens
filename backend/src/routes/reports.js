import { Router, raw } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimiter.js';
import { cleanupPhotoTypes, getCleanupPhoto, saveCleanupPhoto } from '../controllers/cleanupPhotos.js';
import {
  createReport,
  getReports,
  getReportById,
  updateReportStatus,
  getCurrentProfile,
  getReportHistory,
  updateProfile,
  exportReportsCsv,
  checkDuplicateReport,
  getEscalatedReports,
  submitReportFeedback,
  reopenReport,
  deleteReport,
  escalateReport,
  updateReportPriority,
} from '../controllers/reports.js';

const router = Router();

// Stricter rate limiter for report creation and duplicate checks (30 req/min)
const reportMutationLimiter = createRateLimiter({
  windowMs: 60000,
  max: 30,
  keyPrefix: 'rep_post',
  message: 'Too many reports submitted. Please wait before submitting more.',
});

// Centralized authentication on all standard report endpoints
router.use(requireAuth);

router.get('/me', getCurrentProfile);
router.patch('/me', updateProfile);
router.get('/export/csv', requireRole('admin'), exportReportsCsv);
router.post('/check-duplicate', reportMutationLimiter, checkDuplicateReport);
router.get('/escalations', requireRole('admin'), getEscalatedReports);
router.post('/', reportMutationLimiter, createReport);
router.get('/', getReports);
router.get('/:id', getReportById);
router.get('/:id/history', getReportHistory);
router.get('/:id/cleanup-photo', requireRole('admin'), getCleanupPhoto);
router.put(
  '/:id/cleanup-photo',
  requireRole('admin'),
  raw({ type: cleanupPhotoTypes, limit: '5mb', inflate: false }),
  saveCleanupPhoto
);
router.patch('/:id/status', requireRole('admin'), updateReportStatus);
router.delete('/:id', deleteReport);
router.post('/:id/feedback', submitReportFeedback);
router.post('/:id/reopen', reopenReport);
router.post('/:id/escalate', requireRole('admin'), escalateReport);
router.patch('/:id/priority', requireRole('admin'), updateReportPriority);

export default router;

