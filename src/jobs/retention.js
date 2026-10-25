import { query } from '../config/database.js';

/**
 * Purge stale vehicle location telemetry older than the retention threshold.
 *
 * @param {number} [retentionDays] - Retention window in days (defaults to process.env.VEHICLE_LOCATION_RETENTION_DAYS or 30)
 * @param {Object} [db] - Database query interface
 * @returns {Promise<{ deletedRows: number, retentionDays: number }>}
 */
export async function purgeStaleVehicleLocations(
  retentionDays = parseInt(process.env.VEHICLE_LOCATION_RETENTION_DAYS, 10) || 30,
  db = { query }
) {
  const safeDays = Math.max(1, Math.min(3650, Number(retentionDays) || 30));
  const selectQuery = db.query || query;

  const result = await selectQuery(
    `DELETE FROM vehicle_locations
     WHERE recorded_at < NOW() - ($1 || ' days')::INTERVAL
     RETURNING id`,
    [safeDays]
  );

  const deletedRows = result.rowCount ?? (result.rows ? result.rows.length : 0);
  return { deletedRows, retentionDays: safeDays };
}

// If run directly from CLI
if (process.argv[1] && process.argv[1].endsWith('retention.js')) {
  console.log('[job:retention] Starting vehicle telemetry retention purge...');
  purgeStaleVehicleLocations()
    .then((res) => {
      console.log(`[job:retention] Purged ${res.deletedRows} records older than ${res.retentionDays} days.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[job:retention] Purge failed:', err);
      process.exit(1);
    });
}
