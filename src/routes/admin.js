import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  listSupervisorWards,
  assignSupervisorWard,
  removeSupervisorWard,
  getWorkers,
  createWorker,
  deleteWorker,
  listUsers,
  updateUserRole,
  updateUserStatus,
  createWard,
  updateWard,
  createCategory,
  updateCategory,
  getSupervisorAuditHistory,
  inviteStaff,
  getAdminAuditActions,
} from '../controllers/admin.js';

const router = Router();

router.use(requireAuth);

// Workers endpoint is accessible to supervisors and admins for assignment dispatching
router.get('/workers', requireRole('supervisor', 'admin'), getWorkers);

// All subsequent administration endpoints are strictly admin-only
router.use(requireRole('admin'));

router.post('/workers', createWorker);
router.delete('/workers/:id', deleteWorker);

router.post('/staff/invite', inviteStaff);
router.get('/audit/actions', getAdminAuditActions);
router.get('/audit/supervisors', getSupervisorAuditHistory);

router.get('/users', listUsers);
router.patch('/users/:id/role', updateUserRole);
router.patch('/users/:id/status', updateUserStatus);

router.post('/wards', createWard);
router.patch('/wards/:id', updateWard);

router.post('/categories', createCategory);
router.patch('/categories/:id', updateCategory);

router.get('/supervisors/:supervisorId/wards', listSupervisorWards);
router.post('/supervisors/:supervisorId/wards', assignSupervisorWard);
router.post('/supervisors/:supervisorId/wards/:wardId', assignSupervisorWard);
router.delete('/supervisors/:supervisorId/wards/:wardId', removeSupervisorWard);
router.delete('/supervisors/:supervisorId/wards', removeSupervisorWard);

export default router;
