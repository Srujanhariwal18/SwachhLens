/**
 * src/utils/validation.js
 *
 * Reusable validation helpers across controllers and services.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(id) {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

/**
 * Validates that photo_url uses HTTPS and matches the configured storage bucket prefix.
 * @param {string} url
 * @returns {boolean}
 */
export function isValidPhotoUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const bucketPrefix = process.env.STORAGE_BUCKET_URL;
    if (bucketPrefix && !url.startsWith(bucketPrefix)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
