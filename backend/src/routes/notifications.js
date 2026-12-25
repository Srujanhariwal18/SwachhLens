import { createRateLimiter } from '../middlewares/rateLimiter.js';
import { subscription } from '../services/delivery/push.js';
import { query } from '../config/database.js';
import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from '../controllers/notifications.js';

const router = Router();

router.use(requireAuth);
router.put(
  '/push',
  createRateLimiter({ windowMs: 60000, max: 10, keyPrefix: 'push' }),
  async (req, res) => {
    const input = subscription.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: 'Invalid push subscription.' });
    const { endpoint, keys } = input.data;
    await query(
      'INSERT INTO push_subscriptions(endpoint,profile_id,keys) VALUES ($1,$2,$3) ON CONFLICT(endpoint) DO UPDATE SET keys=excluded.keys,profile_id=excluded.profile_id',
      [endpoint, req.user.id, keys],
    );
    res.json({ status: 'success', data: { subscribed: true } });
  },
);

router.get('/unread-count', getUnreadCount);
router.get('/', getNotifications);
router.patch('/read-all', markAllAsRead);
router.patch('/:id/read', markAsRead);

export default router;
