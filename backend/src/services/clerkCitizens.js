import { query } from '../config/database.js';
import { isConfiguredAdminEmail } from '../config/adminIdentity.js';

export function clerkCitizensEnabled() {
  return Boolean(process.env.CLERK_SECRET_KEY || process.env.CLERK_PUBLISHABLE_KEY);
}

function authError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

const profileFields = 'id, email, full_name, role, ward_id, is_active';

export function getVerifiedPrimaryEmail(account) {
  const address = account.emailAddresses.find(item => item.id === account.primaryEmailAddressId);
  const email = address?.emailAddress?.trim().toLowerCase();
  return address?.verification?.status === 'verified' && email && email.length <= 255 ? email : null;
}

export async function authenticateClerkCitizen(token, { allowProvisioning = false } = {}) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  const authorizedParties = (process.env.CLERK_AUTHORIZED_PARTIES || process.env.FRONTEND_ORIGINS || '')
    .split(',').map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean);
  if (!clerkCitizensEnabled()) throw authError(401, 'Invalid session.');
  if (!secretKey || !authorizedParties.length) throw authError(503, 'Citizen sign-in is not configured.');

  const { createClerkClient, verifyToken } = await import('@clerk/backend');
  let claims;
  try {
    claims = await verifyToken(token, { secretKey, authorizedParties });
  } catch {
    throw authError(401, 'Invalid or expired citizen session.');
  }
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 ||
      typeof claims.sid !== 'string' || !claims.sid || claims.sts === 'pending' ||
      typeof claims.azp !== 'string' || !authorizedParties.includes(claims.azp)) {
    throw authError(401, 'Invalid citizen session.');
  }

  const findProfile = async () => (await query(
    `SELECT ${profileFields} FROM profiles WHERE clerk_user_id = $1`, [claims.sub]
  )).rows[0];
  let profile = await findProfile();
  if (!profile && allowProvisioning) {
    const clerk = createClerkClient({ secretKey });
    let account;
    try {
      account = await clerk.users.getUser(claims.sub);
    } catch {
      throw authError(503, 'Could not load your Clerk account. Please try again.');
    }
    const email = getVerifiedPrimaryEmail(account);
    if (!email) {
      throw authError(403, 'Verify your primary email in Clerk before opening a citizen account.');
    }
    if (isConfiguredAdminEmail(email)) throw authError(403, 'Use Admin sign-in for this email address.');
    const name = [account.firstName, account.lastName].filter(Boolean).join(' ').trim().slice(0, 100) || 'Citizen';
    const result = await query(
      `INSERT INTO profiles (clerk_user_id, email, full_name, role)
       VALUES ($1, $2, $3, 'citizen') ON CONFLICT DO NOTHING RETURNING ${profileFields}`,
      [claims.sub, email, name]
    );
    profile = result.rows[0] ?? await findProfile();
    if (!profile) throw authError(409, 'An account already uses that email. Contact the administrator to link it.');
  }

  if (!profile) throw authError(401, 'Set up your citizen profile before using this feature.');
  if (!profile.is_active || profile.role !== 'citizen' || isConfiguredAdminEmail(profile.email)) {
    throw authError(403, 'Citizen account access is disabled.');
  }
  return { ...profile, name: profile.full_name, authProvider: 'clerk' };
}
