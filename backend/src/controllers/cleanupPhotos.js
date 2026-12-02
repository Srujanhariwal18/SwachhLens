import { calculateDistanceMeters } from '../services/duplicateDetection.js';
import { query } from '../config/database.js';
import { isValidUUID } from '../utils/validation.js';

export const cleanupPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];

function isExpectedImage(contentType, data) {
  if (!Buffer.isBuffer(data)) return false;
  if (contentType === 'image/jpeg') return data.subarray(0, 3).toString('hex') === 'ffd8ff';
  if (contentType === 'image/png') return data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (contentType === 'image/webp') {
    return data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

export async function getCleanupPhoto(req, res, next, purpose = 'cleanup') {
  try {
    if (!isValidUUID(req.params.id)) return res.status(400).json({ message: 'Invalid report ID.' });
    const { rows } = await query(
      `SELECT p.content_type, p.image_data
       FROM waste_reports r LEFT JOIN report_cleanup_photos p ON p.report_id = r.id AND p.purpose = $2
       WHERE r.id = $1 AND r.deleted_at IS NULL`, [req.params.id, purpose]
    );
    if (!rows.length) return res.status(404).json({ message: 'Report not found.' });
    const photo = rows[0];
    if (!photo.image_data) return res.sendStatus(204);
    return res.type(photo.content_type).send(photo.image_data);
  } catch (error) {
    next(error);
  }
}

export async function saveCleanupPhoto(req, res, next, purpose = 'cleanup') {
  try {
    if (!isValidUUID(req.params.id)) return res.status(400).json({ message: 'Invalid report ID.' });
    const contentType = req.get('Content-Type');
    if (!isExpectedImage(contentType, req.body)) {
      return res.status(415).json({ message: 'Choose a valid JPEG, PNG, or WebP image.' });
    }
    let distance = null;
    if (purpose === 'cleanup') {
      const {lat, lng, accuracy} = req.query || {};
      if (![lat,lng,accuracy].every(v => typeof v === 'string' && v.trim() && Number.isFinite(+v)) ||
          Math.abs(+lat)>90 || Math.abs(+lng)>180 || +accuracy<0 || +accuracy>50)
        return res.status(400).json({message:'Enable precise location within 50 m accuracy.'});
      const { rows } = await query('SELECT latitude,longitude FROM waste_reports WHERE id=$1 AND deleted_at IS NULL',[req.params.id]);
      if (!rows.length) return res.sendStatus(404);
      distance = calculateDistanceMeters(+lat,+lng,parseFloat(rows[0].latitude),parseFloat(rows[0].longitude));
      if (!(distance<=50)) return res.status(400).json({message:'Upload cleanup evidence within 50 m of the report pin.'});
    }
    const result = await query(
      `INSERT INTO report_cleanup_photos (report_id, content_type, image_data, uploaded_by, purpose, distance_m)
       SELECT id, $2, $3, $4, $5, $6 FROM waste_reports
       WHERE id = $1 AND deleted_at IS NULL AND ($5 = 'cleanup' OR status = 'rejected')
       FOR UPDATE
       ON CONFLICT (report_id, purpose) DO UPDATE SET
         content_type = EXCLUDED.content_type, image_data = EXCLUDED.image_data,
         distance_m = EXCLUDED.distance_m, uploaded_by = EXCLUDED.uploaded_by, uploaded_at = NOW()`,
      [req.params.id, contentType, req.body, req.user.id, purpose, distance]
    );
    if (!result.rowCount) {
      return purpose === 'cleanup'
        ? res.status(404).json({ message: 'Report not found.' })
        : res.status(409).json({ message: 'Review photos can only be saved on a rejected report.' });
    }
    return res.sendStatus(204);
  } catch (error) {
    next(error);
  }
}
