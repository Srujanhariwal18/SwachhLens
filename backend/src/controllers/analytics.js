import { query } from '../config/database.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(id) {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

/**
 * GET /api/v1/analytics/overview
 */
export async function getOverviewAnalytics(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id || !isValidUUID(actor.id)) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['admin', 'supervisor'].includes(actor.role)) {
      const err = new Error('Forbidden. Dashboard analytics require supervisor or admin permissions.');
      err.statusCode = 403;
      return next(err);
    }


    // 1. Report Status Summary
    let reportSql = `
      SELECT
        status,
        COUNT(*)::int AS count
      FROM waste_reports
      WHERE deleted_at IS NULL
    `;
    const reportParams = [];
    reportSql += ' GROUP BY status';

    const reportResult = await query(reportSql, reportParams);

    const counts = {
      submitted: 0,
      verified: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
    };

    let totalReports = 0;
    for (const row of reportResult.rows) {
      if (counts[row.status] !== undefined) {
        counts[row.status] = row.count;
      }
      totalReports += row.count;
    }

    const resolutionRate = totalReports > 0
      ? Number(((counts.resolved / totalReports) * 100).toFixed(1))
      : 0;

    // 2. Collection Records Summary
    let collectionSql = `
      SELECT
        cr.verification_status,
        COUNT(*)::int AS count
      FROM collection_outcomes cr
    `;
    const collectionParams = [];
    collectionSql += ' GROUP BY cr.verification_status';

    const collectionResult = await query(collectionSql, collectionParams);

    let totalRecords = 0;
    let approvedRecords = 0;
    let rejectedRecords = 0;
    let pendingRecords = 0;

    for (const row of collectionResult.rows) {
      const c = row.count;
      totalRecords += c;

      if (row.verification_status === 'approved') approvedRecords = c;
      if (row.verification_status === 'rejected') rejectedRecords = c;
      if (row.verification_status === 'pending') pendingRecords = c;
    }

    const {rows:[personnel]} = await query(`
      SELECT COUNT(*) FILTER (WHERE field_worker AND role='citizen')::int AS active_workers,
        COUNT(*) FILTER (WHERE role='admin')::int AS active_admins,
        COUNT(*) FILTER (WHERE id IN (SELECT assigned_driver_id FROM collection_vehicles))::int AS active_drivers,
        0 AS active_supervisors FROM profiles WHERE is_active`);
    res.status(200).json({
      status: 'success',
      data: {
        reports_summary: {
          total: totalReports,
          ...counts,
          resolution_rate_percent: resolutionRate,
        },
        collections_summary: {
          total_records: totalRecords,
          approved_records: approvedRecords,
          rejected_records: rejectedRecords,
          pending_records: pendingRecords,
        },
        active_personnel: personnel,
      },
    });
  } catch (err) {
    next(err);
  }
}

export const getAnalyticsOverview = getOverviewAnalytics;

/**
 * GET /api/v1/analytics/hotspots
 * Spatial clustering of waste reports over recent days to detect recurring accumulation hotspots.
 */
export async function getHotspotAnalytics(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['driver', 'supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Hotspot analytics are restricted to staff.');
      err.statusCode = 403;
      return next(err);
    }

    let days = parseInt(req.query.days, 10);
    if (isNaN(days) || days < 1) days = 30;
    if (days > 180) days = 180;


    let whereClause = `WHERE deleted_at IS NULL AND created_at >= NOW() - ($1 || ' days')::interval`;
    const params = [days];


    const sql = `
      SELECT
        ROUND(latitude, 3) AS latitude,
        ROUND(longitude, 3) AS longitude,
        COUNT(*)::int AS report_count,
        CASE
          WHEN COUNT(*) >= 10 THEN 'critical'
          WHEN COUNT(*) >= 5 THEN 'high'
          WHEN COUNT(*) >= 2 THEN 'moderate'
          ELSE 'low'
        END AS severity
      FROM waste_reports
      ${whereClause}
      GROUP BY ROUND(latitude, 3), ROUND(longitude, 3)
      HAVING COUNT(*) >= 1
      ORDER BY report_count DESC
      LIMIT 100
    `;

    const result = await query(sql, params);

    res.status(200).json({
      status: 'success',
      data: {
        lookback_days: days,
        hotspots: result.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 */


/**
 * GET /api/v1/analytics/performance
 * Automated operational performance metrics (resolution turnaround time, driver throughput).
 */
export async function getPerformanceInsights(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['admin', 'supervisor'].includes(actor.role)) {
      const err = new Error('Forbidden. Performance analytics require supervisor or admin permissions.');
      err.statusCode = 403;
      return next(err);
    }


    // 1. Report resolution duration and SLA escalation stats
    let reportSql = `
      SELECT
        COUNT(*)::int AS total_reports,
        COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_count,
        COUNT(*) FILTER (WHERE is_escalated = TRUE)::int AS escalated_count,
        COALESCE(SUM(reopened_count), 0)::int AS total_reopened,
        COALESCE(AVG(EXTRACT(EPOCH FROM (COALESCE(resolved_at,updated_at) - created_at))/3600) FILTER (WHERE status = 'resolved'), 0)::numeric(10,2) AS avg_resolution_hours
      FROM waste_reports
      WHERE deleted_at IS NULL
    `;
    const reportParams = [];

    const reportRes = await query(reportSql, reportParams);
    const repStats = reportRes.rows[0] || {};

    const total = repStats.total_reports || 0;
    const resolved = repStats.resolved_count || 0;
    const escalated = repStats.escalated_count || 0;
    const escalationRate = total > 0 ? Number(((escalated / total) * 100).toFixed(1)) : 0;

    // 2. Verified task counts
    let collSql = `
      SELECT
        COUNT(*)::int AS total_collections, SUM(weight_collected_kg) AS collected_kg
      FROM collection_outcomes cr
      WHERE cr.verification_status = 'approved'
    `;
    const collParams = [];
    const collRes = await query(collSql, collParams);
    const collStats = collRes.rows[0] || {};

    // 3. Citizen satisfaction average
    let fbSql = `
      SELECT COALESCE(AVG(rf.rating), 0)::numeric(3,2) AS avg_rating
      FROM report_feedback rf
      JOIN waste_reports wr ON rf.report_id = wr.id
    `;
    const fbParams = [];
    const fbRes = await query(fbSql, fbParams);
    const avgSatisfaction = parseFloat(fbRes.rows[0]?.avg_rating || 0);

    res.status(200).json({
      status: 'success',
      data: {
        total_reports: total,
        total_resolved_reports: resolved,
        average_resolution_hours: parseFloat(repStats.avg_resolution_hours) || 0,
        escalation_rate_percent: escalationRate,
        reopened_reports_count: repStats.total_reopened || 0,
        collected_kg: Number(collStats.collected_kg || 0),
        total_collections_approved: collStats.total_collections || 0,
        average_satisfaction_rating: avgSatisfaction,
      },
    });
  } catch (err) {
    next(err);
  }
}
