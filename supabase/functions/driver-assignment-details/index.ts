import { getDbClient, type DbClient } from './db.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(id: unknown): id is string {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

/**
 * Format a database assignment row into the standard structured API response object.
 * Perfectly matches the Express backend schema.
 */
export function formatAssignmentRow(row: any): any {
  if (!row) return null;

  return {
    id: row.id,
    assignment_code: row.assignment_code,
    status: row.status,
    scheduled_date:
      row.scheduled_date instanceof Date
        ? row.scheduled_date.toISOString().slice(0, 10)
        : (typeof row.scheduled_date === 'string'
            ? row.scheduled_date.slice(0, 10)
            : null),
    notes: row.notes,
    started_at: row.started_at,
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,

    // Flat identifiers and key fields
    vehicle_id: row.vehicle_id,
    vehicle_number: row.vehicle_number,
    vehicle_type: row.vehicle_type,
    report_id: row.report_id,
    report_number: row.report_number,
    bin_id: row.bin_id,
    bin_code: row.bin_code,
    ward_id: row.ward_id,
    ward_number: row.ward_number,
    ward_name: row.ward_name,
    record_id: row.record_id,
    verification_status: row.verification_status || null,

    // Rich structured associations
    vehicle: row.vehicle_id
      ? {
          id: row.vehicle_id,
          vehicle_number: row.vehicle_number,
          vehicle_type: row.vehicle_type,
          capacity_kg: row.vehicle_capacity_kg != null ? Number(row.vehicle_capacity_kg) : null,
          status: row.vehicle_status,
        }
      : null,

    report: row.report_id
      ? {
          id: row.report_id,
          report_number: row.report_number,
          status: row.report_status,
          description: row.report_description,
          address_description: row.report_address_description,
          photo_url: row.report_photo_url,
          priority: row.report_priority,
          latitude: row.report_latitude != null ? Number(row.report_latitude) : null,
          longitude: row.report_longitude != null ? Number(row.report_longitude) : null,
          category_name: row.waste_category_name || null,
        }
      : null,

    bin: row.bin_id
      ? {
          id: row.bin_id,
          bin_code: row.bin_code,
          address_description: row.bin_address_description,
          capacity_liters: row.bin_capacity_liters,
          fill_level_percentage: row.bin_fill_level_percentage,
          status: row.bin_status,
          latitude: row.bin_latitude != null ? Number(row.bin_latitude) : null,
          longitude: row.bin_longitude != null ? Number(row.bin_longitude) : null,
        }
      : null,

    ward: row.ward_id
      ? {
          id: row.ward_id,
          ward_number: row.ward_number,
          name: row.ward_name,
          zone_name: row.zone_name,
        }
      : null,

    collection_record: row.record_id
      ? {
          id: row.record_id,
          verification_status: row.verification_status,
          weight_collected_kg: row.weight_collected_kg != null ? Number(row.weight_collected_kg) : null,
          before_photo_url: row.before_photo_url,
          after_photo_url: row.after_photo_url,
          driver_notes: row.driver_notes,
          supervisor_notes: row.supervisor_notes,
          collected_at: row.collected_at,
          verified_at: row.verified_at,
          verified_by: row.verified_by,
        }
      : null,
  };
}

/**
 * Base SQL query for single assignment details.
 * Parameterized to enforce driver ownership ($1 = assignment.id, $2 = driver.id).
 */
export const ASSIGNMENT_DETAILS_SQL = `
  SELECT
    a.id,
    a.assignment_code,
    a.status,
    a.scheduled_date,
    a.notes,
    a.started_at,
    a.completed_at,
    a.created_at,
    a.updated_at,
    -- Vehicle details
    a.vehicle_id,
    v.vehicle_number,
    v.vehicle_type,
    v.capacity_kg AS vehicle_capacity_kg,
    v.status AS vehicle_status,
    -- Waste Report details
    a.report_id,
    r.report_number,
    r.status AS report_status,
    r.description AS report_description,
    r.address_description AS report_address_description,
    r.photo_url AS report_photo_url,
    r.priority AS report_priority,
    r.latitude AS report_latitude,
    r.longitude AS report_longitude,
    r.category_id AS report_category_id,
    cat.name AS waste_category_name,
    -- Bin details
    a.bin_id,
    b.bin_code,
    b.address_description AS bin_address_description,
    b.capacity_liters AS bin_capacity_liters,
    b.fill_level_percentage AS bin_fill_level_percentage,
    b.status AS bin_status,
    b.latitude AS bin_latitude,
    b.longitude AS bin_longitude,
    -- Ward details
    COALESCE(r.ward_id, b.ward_id) AS ward_id,
    w.ward_number,
    w.name AS ward_name,
    w.zone_name,
    -- Collection Record & Verification details
    cr.id AS record_id,
    cr.verification_status,
    cr.weight_collected_kg,
    cr.before_photo_url,
    cr.after_photo_url,
    cr.driver_notes,
    cr.supervisor_notes,
    cr.collected_at,
    cr.verified_at,
    cr.verified_by
  FROM collection_assignments a
  LEFT JOIN collection_vehicles v ON a.vehicle_id = v.id
  LEFT JOIN waste_reports r ON a.report_id = r.id AND r.deleted_at IS NULL
  LEFT JOIN waste_categories cat ON r.category_id = cat.id
  LEFT JOIN bins b ON a.bin_id = b.id
  LEFT JOIN wards w ON w.id = COALESCE(r.ward_id, b.ward_id)
  LEFT JOIN collection_records cr ON a.id = cr.assignment_id
  WHERE a.id = $1 AND a.driver_id = $2
`;

// Pluggable token verifier for testing / dependency injection
let customTokenVerifier: ((token: string, options?: any) => Promise<any>) | null = null;

export function setTokenVerifier(verifier: ((token: string, options?: any) => Promise<any>) | null) {
  customTokenVerifier = verifier;
}

export function resetTokenVerifier() {
  customTokenVerifier = null;
}

/**
 * Helper to retrieve environment variable across Deno, Node, or explicit overrides.
 */
function getEnv(key: string, overrides?: Record<string, string>): string | undefined {
  if (overrides && overrides[key] !== undefined) {
    return overrides[key];
  }
  if (typeof Deno !== 'undefined' && (Deno as any).env) {
    return (Deno as any).env.get(key);
  }
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key];
  }
  return undefined;
}

/**
 * Build Clerk JWT verification options from environment.
 */
export function getClerkVerifyOptions(overrides?: Record<string, string>): Record<string, any> {
  const options: Record<string, any> = {};
  const secretKey = getEnv('CLERK_SECRET_KEY', overrides);
  if (secretKey) options.secretKey = secretKey;

  const jwtKey = getEnv('CLERK_JWT_KEY', overrides);
  if (jwtKey) options.jwtKey = jwtKey;

  const issuer = getEnv('CLERK_ISSUER', overrides);
  if (issuer) options.issuer = issuer;

  const audience = getEnv('CLERK_AUDIENCE', overrides);
  if (audience) options.audience = audience;

  const parties = getEnv('CLERK_AUTHORIZED_PARTIES', overrides);
  if (parties) {
    options.authorizedParties = parties
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  return options;
}

/**
 * Verify a Clerk token cryptographically.
 */
export async function verifyClerkToken(token: string, overrides?: Record<string, string>): Promise<any> {
  const options = getClerkVerifyOptions(overrides);
  if (customTokenVerifier) {
    return customTokenVerifier(token, options);
  }

  const clerk = await import('@clerk/backend');
  const verifyTokenFn = clerk.verifyToken || (clerk.default && (clerk.default as any).verifyToken);
  if (typeof verifyTokenFn !== 'function') {
    throw new Error('Clerk verifyToken function is not available.');
  }
  return verifyTokenFn(token, options);
}

/**
 * Construct CORS headers based on environment allowlist.
 */
export function buildCorsHeaders(origin: string | null, overrides?: Record<string, string>): {
  headers: Record<string, string>;
  isAllowed: boolean;
} {
  const rawOrigins =
    getEnv('FRONTEND_ORIGINS', overrides) ||
    getEnv('CORS_ALLOWED_ORIGINS', overrides) ||
    (getEnv('NODE_ENV', overrides) === 'production'
      ? ''
      : 'http://localhost:3000,http://localhost:5173');

  const allowedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const baseHeaders: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, x-client-info, apikey, x-test-role',
    'Access-Control-Max-Age': '86400',
  };

  // If no Origin header was sent (e.g. server-to-server, curl), permit request without CORS origin reflection
  if (!origin) {
    return { headers: baseHeaders, isAllowed: true };
  }

  // Non-production wildcard support
  if (getEnv('NODE_ENV', overrides) !== 'production' && allowedOrigins.includes('*')) {
    return {
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
      },
      isAllowed: true,
    };
  }

  if (allowedOrigins.includes(origin)) {
    return {
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
      },
      isAllowed: true,
    };
  }

  return { headers: baseHeaders, isAllowed: false };
}

/**
 * Create a standard JSON Response.
 */
function jsonResponse(
  body: any,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

/**
 * Extract assignmentId from URL path or search parameters.
 */
export function extractAssignmentId(url: URL): string | null {
  const param = url.searchParams.get('assignmentId');
  if (param) return param.trim();

  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length > 0) {
    const last = segments[segments.length - 1];
    return last.trim();
  }
  return null;
}

/**
 * Main HTTP request handler for the driver-assignment-details Edge Function.
 * Compatible with Deno.serve and standard Web Request / Response.
 */
export async function handleRequest(
  req: Request,
  envOverrides?: Record<string, string>,
  dbClientOverride?: DbClient
): Promise<Response> {
  const origin = req.headers.get('origin');
  const { headers: corsHeaders, isAllowed } = buildCorsHeaders(origin, envOverrides);

  // 1. Enforce CORS origin policy
  if (origin && !isAllowed) {
    return jsonResponse(
      { status: 'error', message: 'Not allowed by CORS' },
      403,
      corsHeaders
    );
  }

  // 2. Handle CORS preflight OPTIONS request
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  // 3. Method check: strictly read-only GET
  if (req.method !== 'GET') {
    return jsonResponse(
      { status: 'error', message: 'Method Not Allowed' },
      405,
      corsHeaders
    );
  }

  try {
    const url = new URL(req.url);
    const assignmentId = extractAssignmentId(url);

    // 4. Validate assignment ID format
    if (!assignmentId || !isValidUUID(assignmentId)) {
      return jsonResponse(
        { status: 'error', message: 'Invalid assignment ID format. Expected a valid UUID.' },
        400,
        corsHeaders
      );
    }

    // 5. Extract Authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader || typeof authHeader !== 'string') {
      return jsonResponse(
        { status: 'error', message: 'Authentication required. Valid authenticated credentials are required.' },
        401,
        corsHeaders
      );
    }

    const trimmed = authHeader.trim();
    if (!trimmed.toLowerCase().startsWith('bearer ') && trimmed.toLowerCase() !== 'bearer') {
      return jsonResponse(
        { status: 'error', message: "Malformed Authorization header. Format must be 'Bearer <token>'." },
        401,
        corsHeaders
      );
    }

    const token = trimmed.slice(6).trim();
    if (!token) {
      return jsonResponse(
        { status: 'error', message: 'Empty Bearer token.' },
        401,
        corsHeaders
      );
    }

    // 6. Token verification
    let authenticatedActor: { id?: string; clerkUserId?: string };
    const nodeEnv = getEnv('NODE_ENV', envOverrides);

    if (isValidUUID(token)) {
      // Mock Bearer UUID token is strictly rejected in production
      if (nodeEnv === 'production') {
        return jsonResponse(
          {
            status: 'error',
            message: 'Authentication required. Mock authentication is strictly disabled in production.',
          },
          401,
          corsHeaders
        );
      }
      authenticatedActor = { id: token };
    } else {
      let verifiedPayload: any;
      try {
        verifiedPayload = await verifyClerkToken(token, envOverrides);
      } catch (verifyErr: any) {
        return jsonResponse(
          {
            status: 'error',
            message: `Authentication required. ${verifyErr?.message || 'Invalid token.'}`,
          },
          401,
          corsHeaders
        );
      }

      if (
        !verifiedPayload ||
        typeof verifiedPayload.sub !== 'string' ||
        verifiedPayload.sub.trim().length === 0
      ) {
        return jsonResponse(
          {
            status: 'error',
            message: 'Authentication required. Token missing subject claim (sub).',
          },
          401,
          corsHeaders
        );
      }

      authenticatedActor = { clerkUserId: verifiedPayload.sub.trim() };
    }

    // 7. Authoritative profile mapping from database
    const db = dbClientOverride || (await getDbClient(envOverrides));

    let profileResult: { rows: any[] };
    if (authenticatedActor.clerkUserId) {
      profileResult = await db.query(
        'SELECT id, clerk_user_id, email, full_name, role, is_active, phone_number FROM profiles WHERE clerk_user_id = $1',
        [authenticatedActor.clerkUserId]
      );
    } else {
      profileResult = await db.query(
        'SELECT id, clerk_user_id, email, full_name, role, is_active, phone_number FROM profiles WHERE id = $1',
        [authenticatedActor.id]
      );
    }

    if (profileResult.rows.length === 0) {
      return jsonResponse(
        {
          status: 'error',
          message: authenticatedActor.clerkUserId
            ? 'Authentication required. User profile not found for authenticated Clerk identity.'
            : 'Forbidden. User profile is inactive or not found.',
        },
        authenticatedActor.clerkUserId ? 401 : 403,
        corsHeaders
      );
    }

    const profile = profileResult.rows[0];

    // 8. Enforce active profile check
    if (!profile.is_active) {
      return jsonResponse(
        { status: 'error', message: 'Forbidden. User profile is inactive or not found.' },
        403,
        corsHeaders
      );
    }

    // 9. Enforce driver role requirement
    if (profile.role !== 'driver') {
      return jsonResponse(
        { status: 'error', message: 'Forbidden. Only active drivers can access the driver dashboard.' },
        403,
        corsHeaders
      );
    }

    // 10. Query assignment with ownership constraint (a.id = $1 AND a.driver_id = $2)
    const assignmentResult = await db.query(ASSIGNMENT_DETAILS_SQL, [assignmentId, profile.id]);

    if (assignmentResult.rows.length === 0) {
      return jsonResponse(
        { status: 'error', message: 'Collection assignment not found' },
        404,
        corsHeaders
      );
    }

    // 11. Format and return assignment details
    const formattedAssignment = formatAssignmentRow(assignmentResult.rows[0]);

    return jsonResponse(
      { status: 'success', data: formattedAssignment },
      200,
      corsHeaders
    );
  } catch (err: any) {
    // Safe error logging: never expose passwords, tokens, or internal stack traces
    console.error(
      'Unhandled Supabase Edge Function error [driver-assignment-details]:',
      err?.message || 'Internal Server Error'
    );
    return jsonResponse(
      {
        status: 'error',
        message: 'Internal Server Error',
        timestamp: new Date().toISOString(),
      },
      500,
      corsHeaders
    );
  }
}

// Start Deno server automatically if executed in Supabase Edge Runtime
if (typeof Deno !== 'undefined' && typeof (Deno as any).serve === 'function') {
  (Deno as any).serve((req: Request) => handleRequest(req));
}
