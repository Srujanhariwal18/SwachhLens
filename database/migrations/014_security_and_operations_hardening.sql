-- Migration 014: Security, Audit Logging, Invitations & Operations Hardening
-- Depends on: 002 (wards), 003 (profiles), 005 (categories, bins), 007 (waste_reports), 008 (assignments)

-- 1. Admin Audit Log table for administrative tracking
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID         NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action      VARCHAR(50)  NOT NULL,
  target_type VARCHAR(50)  NOT NULL,
  target_id   VARCHAR(100),
  details     JSONB,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created_at
  ON admin_audit_log (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_action
  ON admin_audit_log (action);

CREATE INDEX IF NOT EXISTS idx_admin_audit_target
  ON admin_audit_log (target_type, target_id);

-- 2. Staff Invitations table for controlled staff onboarding
CREATE TABLE IF NOT EXISTS invitations (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  email       VARCHAR(255) NOT NULL UNIQUE,
  role        VARCHAR(20)  NOT NULL CHECK (role IN ('citizen', 'driver', 'supervisor', 'admin')),
  ward_id     UUID         REFERENCES wards(id) ON DELETE SET NULL,
  invited_by  UUID         NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status      VARCHAR(20)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitations_email_status
  ON invitations (email, status);

-- 3. Composite index on bins (ward_id, status)
CREATE INDEX IF NOT EXISTS idx_bins_ward_id_status
  ON bins (ward_id, status);

-- 4. Spatial index on active waste reports
CREATE INDEX IF NOT EXISTS idx_waste_reports_lat_lon_active
  ON waste_reports (latitude, longitude)
  WHERE deleted_at IS NULL;

-- 5. Cancellation tracking columns on collection_assignments
ALTER TABLE collection_assignments
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

-- 6. Support 'deleted' status in report_status_history
DO $$
BEGIN
  ALTER TABLE report_status_history
    DROP CONSTRAINT IF EXISTS report_status_history_new_status_check;
  ALTER TABLE report_status_history
    ADD CONSTRAINT report_status_history_new_status_check
    CHECK (new_status IN ('submitted', 'verified', 'assigned', 'in_progress', 'resolved', 'rejected', 'deleted'));

  ALTER TABLE report_status_history
    DROP CONSTRAINT IF EXISTS report_status_history_previous_status_check;
  ALTER TABLE report_status_history
    ADD CONSTRAINT report_status_history_previous_status_check
    CHECK (
      previous_status IS NULL OR
      previous_status IN ('submitted', 'verified', 'assigned', 'in_progress', 'resolved', 'rejected', 'deleted')
    );
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END $$;

-- 7. Sequence for collision-safe crypto assignment codes
CREATE SEQUENCE IF NOT EXISTS assignment_code_seq START WITH 1 INCREMENT BY 1;


