import { Webhook } from 'standardwebhooks';
import { query } from '../config/database.js';

let customWebhookVerifier = null;

export function setWebhookVerifier(verifier) {
  customWebhookVerifier = verifier;
}

export function resetWebhookVerifier() {
  customWebhookVerifier = null;
}

/**
 * Verify Clerk webhook signature using standardwebhooks.
 * Supports Svix headers: svix-id, svix-timestamp, svix-signature (or webhook-id, etc.).
 * @param {string} rawBody
 * @param {Record<string, string | undefined>} headers
 * @param {string} [secret=process.env.CLERK_WEBHOOK_SECRET]
 * @returns {any} Verified payload
 */
export function verifyClerkWebhook(rawBody, headers, secret = process.env.CLERK_WEBHOOK_SECRET) {
  if (customWebhookVerifier) {
    return customWebhookVerifier(rawBody, headers, secret);
  }

  if (!secret) {
    const err = new Error('Webhook processing disabled: CLERK_WEBHOOK_SECRET is not configured.');
    err.statusCode = 500;
    throw err;
  }

  if (!rawBody || typeof rawBody !== 'string') {
    const err = new Error('Missing raw webhook request body for signature verification.');
    err.statusCode = 400;
    throw err;
  }

  const normalizedHeaders = {
    'webhook-id': headers['svix-id'] || headers['webhook-id'],
    'webhook-timestamp': headers['svix-timestamp'] || headers['webhook-timestamp'],
    'webhook-signature': headers['svix-signature'] || headers['webhook-signature'],
  };

  if (
    !normalizedHeaders['webhook-id'] ||
    !normalizedHeaders['webhook-timestamp'] ||
    !normalizedHeaders['webhook-signature']
  ) {
    const err = new Error('Missing required webhook signature headers (svix-id, svix-timestamp, svix-signature).');
    err.statusCode = 400;
    throw err;
  }

  const wh = new Webhook(secret);
  try {
    return wh.verify(rawBody, normalizedHeaders);
  } catch (verifyErr) {
    const err = new Error(`Invalid webhook signature: ${verifyErr.message || 'Signature verification failed'}`);
    err.statusCode = 400;
    throw err;
  }
}

/**
 * Extract normalized user details from a Clerk webhook event.data payload.
 * @param {Record<string, any>} data
 * @returns {{ clerkUserId: string, email: string, fullName: string, phoneNumber: string | null }}
 */
function extractClerkUserData(data) {
  const clerkUserId = data?.id;
  if (!clerkUserId || typeof clerkUserId !== 'string' || clerkUserId.trim().length === 0) {
    const err = new Error('Invalid webhook payload: Missing user ID.');
    err.statusCode = 400;
    throw err;
  }

  const emailAddresses = Array.isArray(data.email_addresses) ? data.email_addresses : [];
  let email = null;

  if (data.primary_email_address_id) {
    const primaryObj = emailAddresses.find((e) => e.id === data.primary_email_address_id);
    if (primaryObj?.email_address) {
      email = primaryObj.email_address.trim().toLowerCase();
    }
  }

  if (!email && emailAddresses.length > 0 && emailAddresses[0]?.email_address) {
    email = emailAddresses[0].email_address.trim().toLowerCase();
  }

  if (!email) {
    const err = new Error('Invalid webhook payload: Missing primary email address.');
    err.statusCode = 400;
    throw err;
  }

  const firstName = typeof data.first_name === 'string' ? data.first_name.trim() : '';
  const lastName = typeof data.last_name === 'string' ? data.last_name.trim() : '';
  let fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
  if (!fullName) {
    fullName = email.split('@')[0] || 'Anonymous Citizen';
  }

  const phoneNumbers = Array.isArray(data.phone_numbers) ? data.phone_numbers : [];
  let phoneNumber = null;

  if (data.primary_phone_number_id) {
    const primaryPhone = phoneNumbers.find((p) => p.id === data.primary_phone_number_id);
    if (primaryPhone?.phone_number) {
      phoneNumber = primaryPhone.phone_number.trim();
    }
  }

  if (!phoneNumber && phoneNumbers.length > 0 && phoneNumbers[0]?.phone_number) {
    phoneNumber = phoneNumbers[0].phone_number.trim();
  }

  return {
    clerkUserId: clerkUserId.trim(),
    email,
    fullName,
    phoneNumber,
  };
}

/**
 * Handle Clerk user.created event.
 * Idempotently inserts a new profile with default role 'citizen' and is_active = TRUE.
 * If user already exists, updates contact details without altering role or ward_id.
 */
async function handleUserCreated(data) {
  const { clerkUserId, email, fullName, phoneNumber } = extractClerkUserData(data);

  // Security: New Clerk users ALWAYS receive default role 'citizen'.
  // Even if untrusted metadata contains a role, it is never granted here.
  const insertSql = `
    INSERT INTO profiles (
      clerk_user_id,
      email,
      full_name,
      phone_number,
      role,
      is_active
    )
    VALUES ($1, $2, $3, $4, 'citizen', TRUE)
    ON CONFLICT (clerk_user_id) DO UPDATE
    SET
      email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      phone_number = COALESCE(EXCLUDED.phone_number, profiles.phone_number),
      updated_at = NOW()
    -- Security: NEVER overwrite role, ward_id, or is_active on conflict
    RETURNING id, clerk_user_id, email, full_name, role, ward_id, is_active
  `;

  const result = await query(insertSql, [clerkUserId, email, fullName, phoneNumber]);
  return result.rows[0];
}

/**
 * Handle Clerk user.updated event.
 * Updates contact information for existing profile.
 * Security: NEVER modifies role or ward_id.
 */
async function handleUserUpdated(data) {
  const { clerkUserId, email, fullName, phoneNumber } = extractClerkUserData(data);

  const updateSql = `
    UPDATE profiles
    SET
      email = $2,
      full_name = $3,
      phone_number = COALESCE($4, phone_number),
      updated_at = NOW()
    -- Security: role and ward_id are never touched by profile update events
    WHERE clerk_user_id = $1
    RETURNING id, clerk_user_id, email, full_name, role, ward_id, is_active
  `;

  const result = await query(updateSql, [clerkUserId, email, fullName, phoneNumber]);

  // Idempotency: If user.created was missed, insert the user with default citizen role
  if (result.rows.length === 0) {
    return handleUserCreated(data);
  }

  return result.rows[0];
}

/**
 * Handle Clerk user.deleted event.
 * Performs safe soft deactivation (is_active = FALSE).
 * Respects foreign key constraints (ON DELETE RESTRICT in reports & assignments).
 */
async function handleUserDeleted(data) {
  const clerkUserId = data?.id;
  if (!clerkUserId || typeof clerkUserId !== 'string' || clerkUserId.trim().length === 0) {
    const err = new Error('Invalid webhook payload: Missing user ID for user.deleted event.');
    err.statusCode = 400;
    throw err;
  }

  const deactivateSql = `
    UPDATE profiles
    SET
      is_active = FALSE,
      updated_at = NOW()
    WHERE clerk_user_id = $1
    RETURNING id, clerk_user_id, is_active
  `;

  const result = await query(deactivateSql, [clerkUserId.trim()]);
  return result.rows[0] || null;
}

/**
 * Main Clerk webhook controller.
 * POST /api/v1/webhooks/clerk
 */
export async function handleClerkWebhook(req, res, next) {
  try {
    const rawBody = req.rawBody || (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const event = verifyClerkWebhook(rawBody, req.headers);

    if (!event || typeof event.type !== 'string') {
      const err = new Error('Invalid webhook payload: Missing event type.');
      err.statusCode = 400;
      return next(err);
    }

    let processedRecord = null;

    switch (event.type) {
      case 'user.created':
        processedRecord = await handleUserCreated(event.data);
        break;

      case 'user.updated':
        processedRecord = await handleUserUpdated(event.data);
        break;

      case 'user.deleted':
        processedRecord = await handleUserDeleted(event.data);
        break;

      default:
        // Acknowledge unhandled event types with 200 OK to prevent Clerk retry storms
        return res.status(200).json({
          status: 'success',
          message: `Ignored unhandled webhook event: ${event.type}`,
        });
    }

    res.status(200).json({
      status: 'success',
      data: {
        eventType: event.type,
        profile: processedRecord,
      },
    });
  } catch (err) {
    next(err);
  }
}
