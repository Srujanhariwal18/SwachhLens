import 'dotenv/config';
import { createClerkClient } from '@clerk/backend';
import { isConfiguredAdminEmail } from '../src/config/adminIdentity.js';
import { closePool, withTransaction } from '../src/config/database.js';
import { getVerifiedPrimaryEmail } from '../src/services/clerkCitizens.js';

try {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || isConfiguredAdminEmail(email)) throw new Error('Provide an existing citizen email.');
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey) throw new Error('Set CLERK_SECRET_KEY before linking a citizen.');

  const clerk = createClerkClient({ secretKey });
  const { data } = await clerk.users.getUserList({ emailAddress: [email] });
  const account = data.find(user => getVerifiedPrimaryEmail(user) === email);
  if (!account) throw new Error('No Clerk account uses this email as a verified primary email.');

  await withTransaction(async client => {
    const { rows: [profile] } = await client.query(
      `SELECT id, clerk_user_id FROM profiles
       WHERE LOWER(TRIM(email)) = $1 AND role = 'citizen' AND is_active FOR UPDATE`,
      [email]
    );
    if (!profile) throw new Error('No active citizen profile found.');
    if (profile.clerk_user_id && profile.clerk_user_id !== account.id) {
      throw new Error('This profile is already linked to another Clerk account.');
    }
    if (!profile.clerk_user_id) {
      await client.query('UPDATE profiles SET clerk_user_id = $1 WHERE id = $2', [account.id, profile.id]);
      await client.query('DELETE FROM auth_sessions WHERE profile_id = $1', [profile.id]);
    }
  });
  console.log('Citizen profile linked.');
} catch (error) {
  console.error(error.code === '23505' ? 'This Clerk account is already linked to a profile.' : error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
