-- Remove retired driver and supervisor account roles from existing deployments.
-- Existing staff accounts are retained as citizens so they lose privileged access
-- without losing their profile, reporting history, or authentication identity.

UPDATE profiles
SET role = 'citizen', updated_at = NOW()
WHERE role IN ('driver', 'supervisor');

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('citizen', 'admin'));

UPDATE invitations
SET role = 'citizen', updated_at = NOW()
WHERE role IN ('driver', 'supervisor');

ALTER TABLE invitations DROP CONSTRAINT IF EXISTS invitations_role_check;
ALTER TABLE invitations
  ADD CONSTRAINT invitations_role_check CHECK (role IN ('citizen', 'admin'));

-- Ward-supervisor mappings have no meaning once supervisors are retired.
ALTER TABLE wards DROP CONSTRAINT IF EXISTS wards_supervisor_id_fkey;
ALTER TABLE wards DROP COLUMN IF EXISTS supervisor_id;
-- Keep historical records and avoid breaking objects that depend on these tables.
ALTER TABLE IF EXISTS supervisor_ward_assignment_history RENAME TO archived_supervisor_ward_assignment_history;
ALTER TABLE IF EXISTS supervisor_ward_assignments RENAME TO archived_supervisor_ward_assignments;
