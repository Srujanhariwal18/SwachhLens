-- Migration 015: Row Level Security (RLS) Baseline Hardening
-- Enforces deny-all by default for untrusted client roles (anon, authenticated)
-- on all tables. Production Express app connects via direct database connection (service pooler).

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'wards',
    'profiles',
    'waste_categories',
    'bins',
    'collection_vehicles',
    'waste_reports',
    'report_status_history',
    'collection_assignments',
    'collection_records',
    'notifications',
    'supervisor_ward_assignments',
    'supervisor_ward_assignment_history',
    'vehicle_locations',
    'report_feedback',
    'vehicle_alerts',
    'admin_audit_log',
    'invitations'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = tbl) THEN
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
      -- Revoke direct permissions from anon and authenticated client roles
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE format('REVOKE ALL ON %I FROM anon;', tbl);
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE format('REVOKE ALL ON %I FROM authenticated;', tbl);
      END IF;
    END IF;
  END LOOP;
END $$;
