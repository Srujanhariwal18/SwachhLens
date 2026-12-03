import { Router } from 'express';
import {
  getOverviewAnalytics,
  getHotspotAnalytics,
  getPerformanceInsights,
} from '../controllers/analytics.js';

import { requireAuth } from '../middlewares/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', getOverviewAnalytics);
router.get('/hotspots', getHotspotAnalytics);
router.get('/performance', getPerformanceInsights);

export default router;