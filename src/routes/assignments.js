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

router.post('/', requireRole('supervisor', 'admin'), createAssignment);
router.get('/', requireRole('driver', 'supervisor', 'admin'), getAssignments);
router.get('/:id', requireRole('driver', 'supervisor', 'admin'), getAssignmentById);
router.patch('/:id/start', requireRole('driver', 'supervisor', 'admin'), startAssignment);
router.patch('/:id/complete', requireRole('driver', 'supervisor', 'admin'), completeAssignment);
router.post('/:id/issue', requireRole('driver', 'supervisor', 'admin'), reportAssignmentIssue);
router.post('/:id/resume', requireRole('driver', 'supervisor', 'admin'), resumeAssignment);
router.patch('/:id/resume', requireRole('driver', 'supervisor', 'admin'), resumeAssignment);
router.post('/:id/retry', requireRole('driver', 'supervisor', 'admin'), retryAssignment);
router.patch('/:id/retry', requireRole('driver', 'supervisor', 'admin'), retryAssignment);
router.patch('/:id/cancel', requireRole('supervisor', 'admin'), cancelAssignment);
router.patch('/:id/reassign', requireRole('supervisor', 'admin'), reassignAssignment);

export default router;
