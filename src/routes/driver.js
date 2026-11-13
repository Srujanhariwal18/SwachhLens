import { Router } from 'express';
import {
  getDriverDashboard,
  getDriverAssignmentById,
} from '../controllers/driver.js';
import {
  reportAssignmentIssue,
  resumeAssignment,
  retryAssignment,
} from '../controllers/assignments.js';

const router = Router();

// GET /api/v1/driver/dashboard
router.get('/dashboard', getDriverDashboard);

// GET /api/v1/driver/assignments (alias to driver assignment feed)
router.get('/assignments', getDriverDashboard);

// GET /api/v1/driver/assignments/:assignmentId
router.get('/assignments/:assignmentId', getDriverAssignmentById);

// POST /api/v1/driver/assignments/:assignmentId/issue
router.post('/assignments/:assignmentId/issue', reportAssignmentIssue);

// POST & PATCH /api/v1/driver/assignments/:assignmentId/resume
router.post('/assignments/:assignmentId/resume', resumeAssignment);
router.patch('/assignments/:assignmentId/resume', resumeAssignment);

// POST & PATCH /api/v1/driver/assignments/:assignmentId/retry
router.post('/assignments/:assignmentId/retry', retryAssignment);
router.patch('/assignments/:assignmentId/retry', retryAssignment);

export default router;
