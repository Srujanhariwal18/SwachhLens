import { Router } from 'express';
import {
  listSupervisorWards,
  assignSupervisorWard,
  removeSupervisorWard,
} from '../controllers/admin.js';

const router = Router();

router.get('/supervisors/:supervisorId/wards', listSupervisorWards);
router.post('/supervisors/:supervisorId/wards', assignSupervisorWard);
router.post('/supervisors/:supervisorId/wards/:wardId', assignSupervisorWard);
router.delete('/supervisors/:supervisorId/wards/:wardId', removeSupervisorWard);
router.delete('/supervisors/:supervisorId/wards', removeSupervisorWard);

export default router;
