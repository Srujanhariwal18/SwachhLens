ALTER TABLE profiles ADD COLUMN IF NOT EXISTS field_worker boolean NOT NULL DEFAULT false;
ALTER TABLE waste_reports
 ADD COLUMN IF NOT EXISTS worker_id uuid REFERENCES profiles(id),
 ADD COLUMN IF NOT EXISTS proof_version uuid,
 ADD COLUMN IF NOT EXISTS worker_note text;
CREATE INDEX IF NOT EXISTS reports_worker ON waste_reports(worker_id) WHERE worker_id IS NOT NULL;
