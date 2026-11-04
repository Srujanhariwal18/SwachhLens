import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  listSupervisorWards,
  assignSupervisorWard,
  removeSupervisorWard,
  getWorkers,
  getSupervisorAudit,
} from '../controllers/admin.js';

const router = Router();

router.get('/workers', getWorkers);
router.get('/audit/supervisors', getSupervisorAudit);
router.get('/supervisors/:supervisorId/wards', listSupervisorWards);
router.post('/supervisors/:supervisorId/wards', assignSupervisorWard);
router.post('/supervisors/:supervisorId/wards/:wardId', assignSupervisorWard);
router.delete('/supervisors/:supervisorId/wards/:wardId', removeSupervisorWard);
router.delete('/supervisors/:supervisorId/wards', removeSupervisorWard);

export default router;
