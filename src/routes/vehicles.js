import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  assignVehicleDriver,
  getVehicleHistory,
  updateVehicleLocation,
  getVehicleLocations,
  getVehicleCapacity,
  checkVehicleGeofence,
} from '../controllers/vehicles.js';

const router = Router();

router.use(requireAuth);

router.get('/locations', requireRole('driver', 'supervisor', 'admin'), getVehicleLocations);
router.get('/', getVehicles);
router.post('/', requireRole('admin'), createVehicle);
router.get('/:id', getVehicleById);
router.patch('/:id', requireRole('admin'), updateVehicle);
router.patch('/:id/driver', requireRole('supervisor', 'admin'), assignVehicleDriver);
router.get('/:id/history', getVehicleHistory);
router.get('/:id/capacity', getVehicleCapacity);
router.post('/:id/location', updateVehicleLocation);
router.post('/:id/geofence-check', checkVehicleGeofence);

export default router;
