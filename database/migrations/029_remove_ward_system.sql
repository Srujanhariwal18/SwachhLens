-- Reports retain their coordinates and addresses. Assignments remain report-based.
SET LOCAL lock_timeout = '5s';
ALTER TABLE profiles DROP COLUMN ward_id RESTRICT;
ALTER TABLE bins DROP COLUMN ward_id RESTRICT;
ALTER TABLE collection_vehicles DROP COLUMN ward_id RESTRICT;
ALTER TABLE waste_reports DROP COLUMN ward_id RESTRICT;
ALTER TABLE invitations DROP COLUMN ward_id RESTRICT;
DROP TABLE wards RESTRICT;
