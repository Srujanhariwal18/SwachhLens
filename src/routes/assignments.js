import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  createAssignment,
  getAssignments,
  getAssignmentById,
  startAssignment,
  completeAssignment,
  cancelAssignment,
  reassignAssignment,
  reportAssignmentIssue,
  resumeAssignment,
  retryAssignment,
} from '../controllers/assignments.js';

const router = Router();

// Authentication required for all assignment routes
router.use(requireAuth);

router.use(requireRole('admin'));
router.post('/', createAssignment);
router.get('/', getAssignments);
router.get('/:id', getAssignmentById);
router.patch('/:id/start', startAssignment);
router.patch('/:id/complete', completeAssignment);
router.post('/:id/issue', reportAssignmentIssue);
router.post('/:id/resume', resumeAssignment);
router.patch('/:id/resume', resumeAssignment);
router.post('/:id/retry', retryAssignment);
router.patch('/:id/retry', retryAssignment);
router.patch('/:id/cancel', cancelAssignment);
router.patch('/:id/reassign', reassignAssignment);

export default router;
