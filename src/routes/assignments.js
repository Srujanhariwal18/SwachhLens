import { Router } from 'express';
import {
  createAssignment,
  getAssignments,
  getAssignmentById,
} from '../controllers/assignments.js';

const router = Router();

router.post('/', createAssignment);
router.get('/', getAssignments);
router.get('/:id', getAssignmentById);

export default router;
