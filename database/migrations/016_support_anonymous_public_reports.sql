-- Migration 016: Support anonymous public report intake and opaque tracking IDs
-- Public submissions do not have a Clerk-backed profile, so reporter_id must be
-- nullable. Contact details remain available to authorised operational users but
-- are never returned by the public tracking endpoint.

ALTER TABLE waste_reports
  ALTER COLUMN reporter_id DROP NOT NULL;

ALTER TABLE waste_reports
  ADD COLUMN IF NOT EXISTS reporter_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS reporter_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS reporter_phone VARCHAR(50);

-- Existing authenticated reports retain their profile relationship; public
-- reports are efficiently addressable for internal operational queues.
CREATE INDEX IF NOT EXISTS idx_waste_reports_anonymous_active
  ON waste_reports (created_at DESC)
  WHERE reporter_id IS NULL AND deleted_at IS NULL;
