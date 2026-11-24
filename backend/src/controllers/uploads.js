import { randomBytes } from 'node:crypto';
import { getStorageClient } from '../services/storage.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FOLDERS = new Set(['reports', 'evidence']);
const BUCKET_NAME = 'waste-media';

/**
 * POST /api/v1/uploads/presigned-url
 * Generate a validated, isolated upload path and presigned storage URL using Supabase Storage.
 */
export async function getPresignedUploadUrl(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const storage = getStorageClient();
    if (!storage) {
      const err = new Error('Storage service unavailable: Supabase storage is not configured.');
      err.statusCode = 503;
      return next(err);
    }

    const { file_name, file_type, file_size, folder = 'reports' } = req.body || {};

    if (!file_name || typeof file_name !== 'string') {
      const err = new Error('file_name is required.');
      err.statusCode = 400;
      return next(err);
    }

    if (!file_type || !ALLOWED_MIME_TYPES.has(file_type.toLowerCase())) {
      const err = new Error(
        `Invalid file_type: "${file_type}". Only image/jpeg, image/png, and image/webp are allowed.`
      );
      err.statusCode = 400;
      return next(err);
    }

    const size = parseInt(file_size, 10);
    if (isNaN(size) || size <= 0 || size > MAX_FILE_SIZE_BYTES) {
      const err = new Error(
        `Invalid file_size. File size must be between 1 byte and 5MB (${MAX_FILE_SIZE_BYTES} bytes).`
      );
      err.statusCode = 400;
      return next(err);
    }

    if (!ALLOWED_FOLDERS.has(folder)) {
      const err = new Error('Invalid folder. Allowed values: "reports", "evidence".');
      err.statusCode = 400;
      return next(err);
    }

    if (folder === 'evidence' && !['driver', 'supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only drivers, supervisors, and admins can upload collection evidence.');
      err.statusCode = 403;
      return next(err);
    }

    // Sanitize filename
    const sanitizedName = file_name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
    const uniqueToken = randomBytes(8).toString('hex');
    const objectPath = `${folder}/${actor.id}/${Date.now()}_${uniqueToken}_${sanitizedName}`;

    const { data, error } = await storage
      .storage
      .from(BUCKET_NAME)
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      const err = new Error(`Failed to generate signed upload URL: ${error?.message || 'Unknown storage error'}`);
      err.statusCode = 502;
      return next(err);
    }

    const signedUrl = data.signedUrl || data.signed_url;

    res.status(200).json({
      status: 'success',
      data: {
        bucket: BUCKET_NAME,
        path: objectPath,
        signed_url: signedUrl,
        upload_url: signedUrl, // backward compatibility
        token: data.token || uniqueToken,
        expires_in: 3600,
        file_type: file_type.toLowerCase(),
        max_bytes: MAX_FILE_SIZE_BYTES,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/uploads/signed-read-url?path=
 * Authorize and generate a temporary signed URL for viewing private waste-media objects.
 */
export async function getSignedReadUrl(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { path } = req.query;
    if (!path || typeof path !== 'string' || !path.trim()) {
      const err = new Error('Query parameter "path" is required.');
      err.statusCode = 400;
      return next(err);
    }

    const cleanPath = path.trim().replace(/^\/+/, '');

    // Authorization checks:
    // 1. If path is inside actor's own user folder (reports/userId/... or evidence/userId/...)
    const isOwnUpload = cleanPath.includes(`/${actor.id}/`);

    if (!isOwnUpload && actor.role === 'citizen') {
      const err = new Error('Forbidden. You can only view media for your own reports.');
      err.statusCode = 403;
      return next(err);
    }

    const storage = getStorageClient();
    if (!storage) {
      const err = new Error('Storage service unavailable: Supabase storage is not configured.');
      err.statusCode = 503;
      return next(err);
    }

    const expiresIn = 3600; // 1 hour
    const { data, error } = await storage
      .storage
      .from(BUCKET_NAME)
      .createSignedUrl(cleanPath, expiresIn);

    if (error || !data) {
      const err = new Error(`Failed to generate read URL: ${error?.message || 'Object not found'}`);
      err.statusCode = 404;
      return next(err);
    }

    res.status(200).json({
      status: 'success',
      data: {
        path: cleanPath,
        signed_url: data.signedUrl,
        expires_in: expiresIn,
      },
    });
  } catch (err) {
    next(err);
  }
}
