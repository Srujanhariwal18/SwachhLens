import { query } from '../config/database.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUUID(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * GET /api/v1/notifications
 * Lists notifications for the authenticated user with unread count and pagination.
 */
export async function getNotifications(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const recipientId = req.user.id;
    const unreadOnly = req.query.unread_only === 'true' || req.query.unread === 'true';

    let page = parseInt(req.query.page, 10);
    if (isNaN(page) || page < 1) page = 1;

    let limit = parseInt(req.query.limit, 10);
    if (isNaN(limit) || limit < 1) limit = 20;
    if (limit > 100) limit = 100;

    const offset = (page - 1) * limit;

    // Unread count is always computed for the recipient
    const unreadCountResult = await query(
      'SELECT COUNT(*)::int AS count FROM notifications WHERE recipient_id = $1 AND is_read = FALSE',
      [recipientId]
    );
    const unreadCount = unreadCountResult.rows[0]?.count || 0;

    // Filtered total count
    let countSql = 'SELECT COUNT(*)::int AS count FROM notifications WHERE recipient_id = $1';
    const countParams = [recipientId];
    if (unreadOnly) {
      countSql += ' AND is_read = FALSE';
    }
    const totalResult = await query(countSql, countParams);
    const total = totalResult.rows[0]?.count || 0;
    const totalPages = Math.ceil(total / limit) || 1;

    // Fetch notifications
    let fetchSql = `
      SELECT id, recipient_id, title, message, type, entity_type, entity_id, is_read, read_at, created_at
      FROM notifications
      WHERE recipient_id = $1
    `;
    const fetchParams = [recipientId];

    if (unreadOnly) {
      fetchSql += ' AND is_read = FALSE';
    }

    fetchSql += ` ORDER BY created_at DESC LIMIT $${fetchParams.length + 1} OFFSET $${fetchParams.length + 2}`;
    fetchParams.push(limit, offset);

    const listResult = await query(fetchSql, fetchParams);

    res.status(200).json({
      status: 'success',
      data: {
        notifications: listResult.rows,
        unread_count: unreadCount,
        pagination: {
          page,
          limit,
          total,
          total_pages: totalPages,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/notifications/:id/read
 * Mark an individual notification as read.
 */
export async function markAsRead(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isUUID(id)) {
      const err = new Error('Invalid notification ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const updateSql = `
      UPDATE notifications
      SET is_read = TRUE,
          read_at = COALESCE(read_at, NOW())
      WHERE id = $1 AND recipient_id = $2
      RETURNING id, recipient_id, title, message, type, entity_type, entity_id, is_read, read_at, created_at
    `;

    const result = await query(updateSql, [id, req.user.id]);
    if (result.rows.length === 0) {
      const err = new Error('Notification not found or access denied.');
      err.statusCode = 404;
      return next(err);
    }

    res.status(200).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/notifications/read-all
 * Mark all unread notifications as read for current user.
 */
export async function markAllAsRead(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const updateSql = `
      UPDATE notifications
      SET is_read = TRUE,
          read_at = NOW()
      WHERE recipient_id = $1 AND is_read = FALSE
    `;

    const result = await query(updateSql, [req.user.id]);

    res.status(200).json({
      status: 'success',
      data: {
        updated_count: result.rowCount || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/notifications/unread-count
 * Returns only the unread notifications count for the authenticated user.
 */
export async function getUnreadCount(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const result = await query(
      'SELECT COUNT(*)::int AS count FROM notifications WHERE recipient_id = $1 AND is_read = FALSE',
      [req.user.id]
    );

    res.status(200).json({
      status: 'success',
      data: {
        unread_count: result.rows[0]?.count || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}
