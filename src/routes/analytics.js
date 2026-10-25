import { Router } from 'express';
import {
  getOverviewAnalytics,
  getHotspotAnalytics,
  getWardCleanliness,
  getPerformanceInsights,
} from '../controllers/analytics.js';

import { requireAuth } from '../middlewares/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', getOverviewAnalytics);
router.get('/hotspots', getHotspotAnalytics);
router.get('/ward-cleanliness', getWardCleanliness);
router.get('/performance', getPerformanceInsights);

export default router;