import { query as defaultQuery } from '../config/database.js';

const VALID_NOTIFICATION_TYPES = [
  'report_update',
  'assignment_dispatch',
  'bin_alert',
  'verification_required',
  'system',
];

/**
 * Dispatch an in-app notification to a user.
 *
 * @param {import('pg').PoolClient | { query: Function }} [client] - Optional transactional client
 * @param {Object} params
 * @param {string} params.recipient_id - Internal profile UUID of recipient
 * @param {string} params.title - Notification title (max 150 chars)
 * @param {string} params.message - Notification body text
 * @param {string} params.type - Allowed type ('report_update', 'assignment_dispatch', 'bin_alert', 'verification_required', 'system')
 * @param {string} [params.entity_type] - Associated entity type (e.g. 'waste_report', 'collection_assignment')
 * @param {string} [params.entity_id] - Associated entity UUID
 * @returns {Promise<Object | null>}
 */
export async function createNotification(
  clientOrParams,
  maybeParams
) {
  let db = defaultQuery;
  let params = clientOrParams;

  if (maybeParams !== undefined) {
    db = clientOrParams.query ? clientOrParams.query.bind(clientOrParams) : clientOrParams;
    params = maybeParams;
  }

  const { recipient_id, title, message, type, entity_type = null, entity_id = null } = params || {};

  if (!recipient_id || !title || !message || !type) {
    return null;
  }

  if (!VALID_NOTIFICATION_TYPES.includes(type)) {
    return null;
  }

  const cleanTitle = String(title).trim().slice(0, 150);
  const cleanMessage = String(message).trim();

  const sql = `
    INSERT INTO notifications (
      recipient_id,
      title,
      message,
      type,
      entity_type,
      entity_id
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, recipient_id, title, message, type, entity_type, entity_id, is_read, created_at
  `;

  const isTransaction = Boolean(maybeParams !== undefined && clientOrParams && typeof clientOrParams.query === 'function');
  if (isTransaction) {
    try {
      await clientOrParams.query('SAVEPOINT notification_savepoint');
    } catch {
      // ignore
    }
  }

  try {
    const result = await db(sql, [
      recipient_id,
      cleanTitle,
      cleanMessage,
      type,
      entity_type,
      entity_id,
    ]);
    if (isTransaction) {
      try {
        await clientOrParams.query('RELEASE SAVEPOINT notification_savepoint');
      } catch {
        // ignore
      }
    }
    return result.rows ? result.rows[0] : null;
  } catch (err) {
    if (isTransaction) {
      try {
        await clientOrParams.query('ROLLBACK TO SAVEPOINT notification_savepoint');
      } catch {
        // ignore
      }
    }
    console.error('Failed to create in-app notification:', err.message);
    return null;
  }
}
