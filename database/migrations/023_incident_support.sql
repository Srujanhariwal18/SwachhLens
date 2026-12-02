CREATE TABLE IF NOT EXISTS report_support (
 report_id uuid REFERENCES waste_reports(id) ON DELETE CASCADE,
 profile_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
 PRIMARY KEY (report_id, profile_id)
);
CREATE INDEX IF NOT EXISTS support_profile ON report_support(profile_id);
ALTER TABLE report_support ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_cleanup_photos ADD COLUMN IF NOT EXISTS distance_m integer;
