ALTER TABLE wards ADD COLUMN public_contact_name text NOT NULL DEFAULT '',
 ADD COLUMN public_contact_phone text NOT NULL DEFAULT '',
 ADD COLUMN office_address text NOT NULL DEFAULT '';
CREATE TABLE worker_attendance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 report_id uuid NOT NULL REFERENCES waste_reports(id),
 worker_id uuid NOT NULL REFERENCES profiles(id),
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 accuracy double precision NOT NULL CHECK(accuracy BETWEEN 0 AND 50),
 distance_m integer NOT NULL CHECK(distance_m BETWEEN 0 AND 50),
 checked_in_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attendance_report_worker_time ON worker_attendance(report_id,worker_id,checked_in_at DESC);
ALTER TABLE worker_attendance ENABLE ROW LEVEL SECURITY;
