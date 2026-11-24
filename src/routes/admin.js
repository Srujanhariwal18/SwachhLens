import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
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
  inviteStaff,
  getAdminAuditActions,
} from '../controllers/admin.js';

const router = Router();

router.use(requireAuth);

// Administration is restricted to administrators.
router.use(requireRole('admin'));

router.post('/staff/invite', inviteStaff);
router.get('/audit/actions', getAdminAuditActions);

router.get('/users', listUsers);
router.patch('/users/:id/role', updateUserRole);
router.patch('/users/:id/status', updateUserStatus);

router.post('/wards', createWard);
router.patch('/wards/:id', updateWard);

router.post('/categories', createCategory);
router.patch('/categories/:id', updateCategory);

export default router;
