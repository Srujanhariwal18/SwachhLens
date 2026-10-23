import { query } from '../config/database.js';

/**
 * List all active waste categories.
 * Filters by is_active = TRUE as supported by the schema.
 */
export async function getCategories(req, res, next) {
  try {
    let result;
    try {
      result = await query(
        `SELECT id, code, name, description, color_code, name_kn, name_hi, is_active, created_at
         FROM waste_categories
         WHERE is_active = TRUE
         ORDER BY name ASC`
      );
    } catch (colErr) {
      if (colErr.message && (colErr.message.includes('name_kn') || colErr.message.includes('name_hi'))) {
        result = await query(
          `SELECT id, code, name, description, color_code, NULL as name_kn, NULL as name_hi, is_active, created_at
           FROM waste_categories
           WHERE is_active = TRUE
           ORDER BY name ASC`
        );
      } else {
        throw colErr;
      }
    }

    res.status(200).json({
      status: 'success',
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}