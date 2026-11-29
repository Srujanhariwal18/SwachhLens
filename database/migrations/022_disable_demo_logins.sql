WITH demo_profiles AS (
  UPDATE profiles
  SET is_active = FALSE, password_hash = NULL, updated_at = NOW()
  WHERE LOWER(TRIM(email)) IN ('admin@demo.in', 'citizen@demo.in', 'admindemo@gmail.com')
  RETURNING id
)
DELETE FROM auth_sessions
WHERE profile_id IN (SELECT id FROM demo_profiles);
