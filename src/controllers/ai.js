import { isValidPhotoUrl } from '../utils/validation.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * POST /api/v1/ai/classify-waste
 * Secure proxy to external AI waste classification model.
 * Never executes URL keyword heuristic.
 * Strictly prevents SSRF by only fetching images from the configured storage bucket.
 */
export async function classifyWasteImage(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const classifierUrl = process.env.AI_CLASSIFIER_URL;
    const classifierKey = process.env.AI_CLASSIFIER_KEY;

    if (!classifierUrl || !classifierKey) {
      return res.status(501).json({
        status: 'error',
        message: 'AI classification not configured',
      });
    }

    const { photo_url, photo_path } = req.body || {};

    if (!photo_url && !photo_path) {
      const err = new Error('photo_url or photo_path is required for classification.');
      err.statusCode = 400;
      return next(err);
    }

    let fetchTargetUrl = photo_url;

    if (photo_url) {
      // Validate that photo_url belongs exclusively to our trusted storage bucket (SSRF protection)
      if (!isValidPhotoUrl(photo_url)) {
        const err = new Error('Invalid photo_url: Image must reside within the authorized storage bucket.');
        err.statusCode = 400;
        return next(err);
      }
    } else {
      const bucketBase = (process.env.STORAGE_BUCKET_URL || 'https://waste-media.example.com').replace(/\/+$/, '');
      fetchTargetUrl = `${bucketBase}/waste-media/${photo_path.replace(/^\/+/, '')}`;
    }

    // Fetch the image from internal storage bucket with a 10s timeout
    let imageResponse;
    try {
      imageResponse = await fetch(fetchTargetUrl, {
        signal: AbortSignal.timeout(10000),
      });
    } catch (fetchErr) {
      const err = new Error(`Failed to fetch image from storage: ${fetchErr.message}`);
      err.statusCode = 502;
      return next(err);
    }

    if (!imageResponse.ok) {
      const err = new Error(`Image not found in storage (HTTP ${imageResponse.status})`);
      err.statusCode = 404;
      return next(err);
    }

    const contentType = imageResponse.headers.get('content-type') || '';
    if (!ALLOWED_MIME_TYPES.has(contentType.toLowerCase())) {
      const err = new Error(`Invalid image type "${contentType}". Only image/jpeg, image/png, and image/webp are supported.`);
      err.statusCode = 400;
      return next(err);
    }

    const arrayBuffer = await imageResponse.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      const err = new Error(`Image exceeds maximum allowed size of 5MB (${arrayBuffer.byteLength} bytes).`);
      err.statusCode = 400;
      return next(err);
    }

    // Proxy image buffer to AI classification service with a 10s timeout
    let classifierResponse;
    try {
      classifierResponse = await fetch(classifierUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${classifierKey}`,
          'Content-Type': contentType,
        },
        body: Buffer.from(arrayBuffer),
        signal: AbortSignal.timeout(10000),
      });
    } catch (proxyErr) {
      const err = new Error(`AI classification service timeout or connection failure: ${proxyErr.message}`);
      err.statusCode = 504;
      return next(err);
    }

    if (!classifierResponse.ok) {
      const err = new Error(`AI classification service error (HTTP ${classifierResponse.status})`);
      err.statusCode = 502;
      return next(err);
    }

    const result = await classifierResponse.json();

    res.status(200).json({
      status: 'success',
      data: {
        dominant_category: result.dominant_category || result.category || 'UNKNOWN',
        category_name: result.category_name || result.name || 'Unclassified Waste',
        confidence: result.confidence ?? 0.85,
        is_overflow: Boolean(result.is_overflow),
        suggested_priority: result.suggested_priority || (result.is_overflow ? 'urgent' : 'medium'),
        recyclable: Boolean(result.recyclable),
        predictions: result.predictions || [],
        classified_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}
