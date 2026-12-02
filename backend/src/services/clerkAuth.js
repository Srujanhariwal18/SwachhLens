import { query } from '../config/database.js';
import { isConfiguredAdminEmail } from '../config/adminIdentity.js';

export function clerkAuthEnabled() {
  return Boolean(process.env.CLERK_SECRET_KEY?.trim() || process.env.CLERK_PUBLISHABLE_KEY?.trim());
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

export async function authenticateClerk(token, { allowProvisioning = false } = {}) {
  if (!clerkAuthEnabled()) throw authError(401, 'Invalid session.');
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey || !/^sk_(test|live)_\S+$/.test(secretKey)) {
    throw authError(503, 'Clerk sign-in requires a valid CLERK_SECRET_KEY on the backend.');
  }
  const authorizedParties = (process.env.CLERK_AUTHORIZED_PARTIES?.trim() || process.env.FRONTEND_ORIGINS || '')
    .split(',').map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean);
  if (!authorizedParties.length) {
    throw authError(503, 'Clerk sign-in requires an allowed frontend origin on the backend.');
  }

  const { createClerkClient, verifyToken } = await import('@clerk/backend');
  let claims;
  try {
    claims = await verifyToken(token, { secretKey, authorizedParties });
  } catch {
    throw authError(401, 'Invalid or expired Clerk session.');
  }
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 ||
      typeof claims.sid !== 'string' || !claims.sid || claims.sts === 'pending' ||
      typeof claims.azp !== 'string' || !authorizedParties.includes(claims.azp)) {
    throw authError(401, 'Invalid Clerk session.');
  }

  const findProfile = async () => (await query(
    `SELECT ${profileFields} FROM profiles WHERE clerk_user_id = $1`, [claims.sub]
  )).rows[0];
  let profile = await findProfile();
  const mayProvision = !profile && allowProvisioning;
  if (profile?.role === 'admin' || mayProvision) {
    const clerk = createClerkClient({ secretKey });
    let account;
    try {
      account = await clerk.users.getUser(claims.sub);
    } catch {
      throw authError(503, 'Could not load your Clerk account. Please try again.');
    }
    const email = getVerifiedPrimaryEmail(account);
    if (account.banned || account.locked || account.deprovisioned || !email) {
      throw authError(403, 'Sign-in requires an active Clerk account with a verified primary email.');
    }
    if (profile?.role === 'admin') {
      if (!isConfiguredAdminEmail(email)) {
        throw authError(403, 'Admin access requires the configured primary email.');
      }
    } else if (isConfiguredAdminEmail(email)) {
      try {
        const result = await query(
          `UPDATE profiles SET clerk_user_id = $1
           WHERE LOWER(TRIM(email)) = $2 AND role = 'admin' AND is_active
             AND (clerk_user_id IS NULL OR clerk_user_id = $1)
           RETURNING ${profileFields}`,
          [claims.sub, email]
        );
        profile = result.rows[0];
      } catch (error) {
        if (error.code !== '23505') throw error;
      }
      if (!profile) {
        throw authError(403, 'The configured admin profile is unavailable or linked to another Clerk account.');
      }
    } else {
      const name = [account.firstName, account.lastName].filter(Boolean).join(' ').trim().slice(0, 100) || 'Citizen';
      const result = await query(
        `INSERT INTO profiles (clerk_user_id, email, full_name, role)
         VALUES ($1, $2, $3, 'citizen') ON CONFLICT DO NOTHING RETURNING ${profileFields}`,
        [claims.sub, email, name]
      );
      profile = result.rows[0] ?? await findProfile();
      if (!profile) throw authError(409, 'An account already uses that email. Contact the administrator to link it.');
      if (profile.role !== 'citizen') throw authError(403, 'The Clerk account is already linked.');
    }
  }

  if (!profile) throw authError(401, 'Set up your profile before using this feature.');
  const expectedRole = isConfiguredAdminEmail(profile.email) ? 'admin' : 'citizen';
  if (!profile.is_active || profile.role !== expectedRole) {
    throw authError(403, 'This account does not have access.');
  }
  return { ...profile, name: profile.full_name, authProvider: 'clerk' };
}
