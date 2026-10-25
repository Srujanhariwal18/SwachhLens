import { query, withTransaction } from '../config/database.js';
import { createNotification } from '../services/notifications.js';

/**
 * Process reports that have breached their SLA deadline.
 * Each report is processed in its own transaction (or isolated block)
 * so that a failure on one report does not abort the processing of others.
 *
 * @param {Object} [db] - Database client or pool (defaults to database.js query/withTransaction)
 * @returns {Promise<{ processed: number, escalated: number, errors: number }>}
 */
export async function processSlaBreaches(db = { query, withTransaction }) {
  const selectQuery = db.query || query;
  const execTx = db.withTransaction || withTransaction;

  const result = await selectQuery(`
    SELECT
      id,
      report_number,
      reporter_id,
      ward_id,
      status,
      priority,
      sla_deadline
    FROM waste_reports
    WHERE deleted_at IS NULL
      AND status IN ('submitted', 'verified', 'assigned', 'in_progress')
      AND is_escalated = FALSE
      AND sla_deadline IS NOT NULL
      AND sla_deadline < NOW()
    ORDER BY sla_deadline ASC
  `);

  const reports = result.rows || [];
  let escalated = 0;
  let errors = 0;

  for (const report of reports) {
    try {
      await execTx(async (client) => {
        // Lock row to prevent race conditions
        const lockRes = await client.query(
          `SELECT id, is_escalated, status, reporter_id, ward_id, report_number
           FROM waste_reports
           WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
          [report.id]
        );

        if (lockRes.rows.length === 0 || lockRes.rows[0].is_escalated) {
          return;
        }

        // 1. Escalate report
        await client.query(
          `UPDATE waste_reports
           SET is_escalated = TRUE,
               escalated_at = NOW(),
               updated_at = NOW()
           WHERE id = $1`,
          [report.id]
        );

        // 2. Insert audit history row
        await client.query(
          `INSERT INTO report_status_history (
             report_id,
             previous_status,
             new_status,
             changed_by,
             reason
           )
           VALUES ($1, $2, $2, NULL, 'Automated SLA breach escalation')`,
          [report.id, report.status]
        );

        // 3. Notify ward supervisors
        let supervisorIds = [];
        if (report.ward_id) {
          const supResult = await client.query(
            `SELECT supervisor_id FROM supervisor_ward_assignments WHERE ward_id = $1
             UNION
             SELECT id FROM profiles WHERE role = 'supervisor' AND ward_id = $1 AND is_active = TRUE`,
            [report.ward_id]
          );
          supervisorIds = supResult.rows.map((r) => r.supervisor_id || r.id);
        }

        for (const supervisorId of supervisorIds) {
          await createNotification(client, {
            recipient_id: supervisorId,
            title: `SLA Breach: Report #${report.report_number}`,
            message: `Report ${report.report_number} has breached its SLA deadline and has been automatically escalated.`,
            type: 'system',
            entity_type: 'waste_report',
            entity_id: report.id,
          });
        }

        // 4. Notify reporter once
        if (report.reporter_id) {
          await createNotification(client, {
            recipient_id: report.reporter_id,
            title: `Report Escalated: #${report.report_number}`,
            message: `Your report #${report.report_number} has been escalated for priority attention due to SLA deadline expiration.`,
            type: 'report_update',
            entity_type: 'waste_report',
            entity_id: report.id,
          });
        }
      });
      escalated++;
    } catch (err) {
      console.error(`[job:sla] Failed to escalate report ${report.id}:`, err.message);
      errors++;
    }
  }

  return { processed: reports.length, escalated, errors };
}

/**
 * Detect vehicles that are 'on_route' but have stale GPS updates (> 10 minutes).
 * Inserts a 'stale_gps' vehicle_alert deduplicated within 30 minutes,
 * and notifies ward supervisors.
 *
 * @param {Object} [db] - Database client or pool
 * @returns {Promise<{ checked: number, alerted: number }>}
 */
export async function detectStaleGps(db = { query, withTransaction }) {
  const selectQuery = db.query || query;
  const execTx = db.withTransaction || withTransaction;

  const result = await selectQuery(`
    SELECT
      v.id,
      v.registration_number,
      v.ward_id,
      v.assigned_driver_id,
      v.current_latitude,
      v.current_longitude,
      v.last_gps_at
    FROM collection_vehicles v
    WHERE v.status = 'on_route'
      AND (v.last_gps_at IS NULL OR v.last_gps_at < NOW() - INTERVAL '10 minutes')
  `);

  const vehicles = result.rows || [];
  let alerted = 0;

  for (const vehicle of vehicles) {
    try {
      await execTx(async (client) => {
        // Deduplicate: check if a stale_gps alert was already logged in the last 30 minutes
        const recentAlert = await client.query(
          `SELECT id FROM vehicle_alerts
           WHERE vehicle_id = $1
             AND alert_type = 'stale_gps'
             AND created_at > NOW() - INTERVAL '30 minutes'
           LIMIT 1`,
          [vehicle.id]
        );

        if (recentAlert.rows.length > 0) {
          return; // Deduplicated
        }

        // Insert vehicle alert
        await client.query(
          `INSERT INTO vehicle_alerts (
             vehicle_id,
             driver_id,
             alert_type,
             message,
             latitude,
             longitude
           )
           VALUES ($1, $2, 'stale_gps', $3, $4, $5)`,
          [
            vehicle.id,
            vehicle.assigned_driver_id || null,
            `Vehicle ${vehicle.registration_number} is on_route but has not updated GPS in over 10 minutes.`,
            vehicle.current_latitude || null,
            vehicle.current_longitude || null,
          ]
        );

        // Notify ward supervisors
        let supervisorIds = [];
        if (vehicle.ward_id) {
          const supResult = await client.query(
            `SELECT supervisor_id FROM supervisor_ward_assignments WHERE ward_id = $1
             UNION
             SELECT id FROM profiles WHERE role = 'supervisor' AND ward_id = $1 AND is_active = TRUE`,
            [vehicle.ward_id]
          );
          supervisorIds = supResult.rows.map((r) => r.supervisor_id || r.id);
        }

        for (const supervisorId of supervisorIds) {
          await createNotification(client, {
            recipient_id: supervisorId,
            title: `Stale GPS Alert: ${vehicle.registration_number}`,
            message: `Vehicle ${vehicle.registration_number} is on_route with stale GPS signal (>10 mins).`,
            type: 'system',
            entity_type: 'collection_vehicle',
            entity_id: vehicle.id,
          });
        }

        alerted++;
      });
    } catch (err) {
      console.error(`[job:sla] Failed to process stale GPS for vehicle ${vehicle.id}:`, err.message);
    }
  }

  return { checked: vehicles.length, alerted };
}

/**
 * Main runner combining SLA breach escalation and Stale GPS detection.
 */
export async function runSlaJob(db = { query, withTransaction }) {
  const slaResult = await processSlaBreaches(db);
  const gpsResult = await detectStaleGps(db);
  return { sla: slaResult, gps: gpsResult };
}

// If run directly from CLI
if (process.argv[1] && process.argv[1].endsWith('sla.js')) {
  console.log('[job:sla] Starting SLA monitoring and stale GPS detection...');
  runSlaJob()
    .then((res) => {
      console.log('[job:sla] Completed successfully:', JSON.stringify(res));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[job:sla] Job failed:', err);
      process.exit(1);
    });
}
