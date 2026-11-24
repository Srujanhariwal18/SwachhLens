/**
 * src/config/admin.js
 *
 * Centralized administration configuration and helper functions.
 */

/**
 * Retrieve the configured list of administrator email addresses.
 * In production (NODE_ENV === 'production'), fails startup if ADMIN_EMAILS is not configured or empty.
 * In non-production, returns configured emails or an empty list if unset.
 *
 * @param {Record<string, string | undefined>} [env=process.env]
 * @returns {string[]} Normalized list of lowercase admin email addresses.
 */
export function getAdminEmails(env = process.env) {
  const raw = env.ADMIN_EMAILS;
  if (!raw || raw.trim().length === 0) {
    if (env.NODE_ENV === 'production') {
      throw new Error('ADMIN_EMAILS configuration is required in production.');
    }
    return [];
  }

  return raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}
