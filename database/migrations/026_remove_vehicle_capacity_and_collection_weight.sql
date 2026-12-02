SET LOCAL lock_timeout = '5s';
ALTER TABLE collection_vehicles DROP COLUMN capacity_kg;
ALTER TABLE collection_records DROP COLUMN weight_collected_kg;
ALTER TABLE vehicle_alerts DROP CONSTRAINT vehicle_alerts_alert_type_check,
 ADD CONSTRAINT vehicle_alerts_alert_type_check
 CHECK (alert_type IN ('route_deviation', 'stale_gps', 'geofence_breach'));
