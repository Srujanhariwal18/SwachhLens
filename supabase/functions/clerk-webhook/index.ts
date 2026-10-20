// Supabase Edge Function: clerk-webhook
// Secure Clerk webhook endpoint for profile synchronization (user.created, user.updated, user.deleted)

import { handleCorsPreflight, buildCorsHeaders, jsonResponse, errorResponse, getEnv } from '../_shared/cors.ts';
import { getDbClient, type DbClient } from '../_shared/db.ts';

let customWebhookVerifier: ((rawBody: string, headers: Record<string, string>, secret?: string) => any) | null = null;

export function setWebhookVerifier(verifier: any) {
  customWebhookVerifier = verifier;
}

export function resetWebhookVerifier() {
  customWebhookVerifier = null;
}

export async function verifyClerkWebhook(
  rawBody: string,
  headers: Record<string, string>,
  secret?: string
): Promise<any> {
  if (customWebhookVerifier) {
    return customWebhookVerifier(rawBody, headers, secret);
  }

  if (!secret) {
    const err: any = new Error('Webhook processing disabled: CLERK_WEBHOOK_SECRET is not configured.');
    err.statusCode = 500;
    throw err;
  }

  if (!rawBody || typeof rawBody !== 'string') {
    const err: any = new Error('Missing raw webhook request body for signature verification.');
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
    const err: any = new Error('Missing required webhook signature headers (svix-id, svix-timestamp, svix-signature).');
    err.statusCode = 400;
    throw err;
  }

  let WebhookClass: any;
  try {
    if (typeof Deno !== 'undefined') {
      const mod = await import('npm:standardwebhooks@^1.0.0');
      WebhookClass = mod.Webhook || mod.default?.Webhook || mod.default;
    } else {
      const mod = await import('standardwebhooks');
      WebhookClass = mod.Webhook || mod.default?.Webhook || mod.default;
    }
  } catch (impErr: any) {
    const err: any = new Error(`Failed to load webhook verification library: ${impErr?.message}`);
    err.statusCode = 500;
    throw err;
  }

  const wh = new WebhookClass(secret);
  try {
    return wh.verify(rawBody, normalizedHeaders);
  } catch (verifyErr: any) {
    const err: any = new Error(`Invalid webhook signature: ${verifyErr.message || 'Signature verification failed'}`);
    err.statusCode = 400;
    throw err;
  }
}

function extractClerkUserData(data: Record<string, any>): {
  clerkUserId: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
} {
  const clerkUserId = data?.id;
  if (!clerkUserId || typeof clerkUserId !== 'string' || clerkUserId.trim().length === 0) {
    const err: any = new Error('Invalid webhook payload: Missing user ID.');
    err.statusCode = 400;
    throw err;
  }

  const emailAddresses = Array.isArray(data.email_addresses) ? data.email_addresses : [];
  let email: string | null = null;

  if (data.primary_email_address_id) {
    const primaryObj = emailAddresses.find((e: any) => e.id === data.primary_email_address_id);
    if (primaryObj?.email_address) {
      email = primaryObj.email_address.trim().toLowerCase();
    }
  }

  if (!email && emailAddresses.length > 0 && emailAddresses[0]?.email_address) {
    email = emailAddresses[0].email_address.trim().toLowerCase();
  }

  if (!email) {
    const err: any = new Error('Invalid webhook payload: Missing primary email address.');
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
  let phoneNumber: string | null = null;

  if (data.primary_phone_number_id) {
    const primaryPhone = phoneNumbers.find((p: any) => p.id === data.primary_phone_number_id);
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

async function handleUserCreated(db: DbClient, data: Record<string, any>) {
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

  const result = await db.query(insertSql, [clerkUserId, email, fullName, phoneNumber]);
  return result.rows[0];
}

async function handleUserUpdated(db: DbClient, data: Record<string, any>) {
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

  const result = await db.query(updateSql, [clerkUserId, email, fullName, phoneNumber]);

  if (result.rows.length === 0) {
    return handleUserCreated(db, data);
  }

  return result.rows[0];
}

async function handleUserDeleted(db: DbClient, data: Record<string, any>) {
  const clerkUserId = data?.id;
  if (!clerkUserId || typeof clerkUserId !== 'string' || clerkUserId.trim().length === 0) {
    const err: any = new Error('Invalid webhook payload: Missing user ID for user.deleted event.');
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

  const result = await db.query(deactivateSql, [clerkUserId.trim()]);
  return result.rows[0] || null;
}

export async function handleRequest(
  req: Request,
  envOverrides?: Record<string, string>,
  dbClientOverride?: DbClient
): Promise<Response> {
  const preflightResponse = handleCorsPreflight(req, envOverrides);
  if (preflightResponse) return preflightResponse;

  const origin = req.headers.get('origin');
  const { headers: corsHeaders } = buildCorsHeaders(origin, envOverrides);

  try {
    if (req.method !== 'POST') {
      return errorResponse('Method Not Allowed', 405, corsHeaders);
    }

    const rawBody = await req.text();
    const headersMap: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headersMap[key.toLowerCase()] = value;
    });

    const webhookSecret = getEnv('CLERK_WEBHOOK_SECRET', envOverrides);
    const event = await verifyClerkWebhook(rawBody, headersMap, webhookSecret);

    if (!event || typeof event.type !== 'string') {
      return errorResponse('Invalid webhook payload: Missing event type.', 400, corsHeaders);
    }

    const db = dbClientOverride || (await getDbClient(envOverrides));
    let resultData: any = null;

    switch (event.type) {
      case 'user.created':
        resultData = await handleUserCreated(db, event.data || {});
        break;
      case 'user.updated':
        resultData = await handleUserUpdated(db, event.data || {});
        break;
      case 'user.deleted':
        resultData = await handleUserDeleted(db, event.data || {});
        break;
      default:
        // Acknowledge unhandled event types gracefully
        return jsonResponse(
          { status: 'ignored', message: `Webhook event '${event.type}' ignored.` },
          200,
          corsHeaders
        );
    }

    return jsonResponse(
      {
        status: 'success',
        event: event.type,
        data: resultData,
      },
      200,
      corsHeaders
    );
  } catch (err: any) {
    const statusCode = typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;
    console.error('Unhandled Supabase Edge Function error [clerk-webhook]:', err?.message || 'Internal Server Error');
    return errorResponse(statusCode === 500 ? 'Internal Server Error' : err.message, statusCode, corsHeaders);
  }
}

if (typeof Deno !== 'undefined' && typeof (Deno as any).serve === 'function') {
  (Deno as any).serve((req: Request) => handleRequest(req));
}
