# Production Deployment & Hosting Guide

This document outlines the deployment configuration, environment variables, health verification, and smoke tests for the **Public Waste Collection Monitoring System** across:
1. **Render Web Service** (Express fallback backend)
2. **Supabase Edge Functions** (Serverless production architecture)

---

## Part 1: Render Production Deployment (Express Fallback)

### 1. Service Specification

- **Service Type**: Web Service
- **Runtime**: Node.js (`node >= 22`, tested on Node 24)
- **Repository Branch**: Deploy from your production branch (e.g., `main` or release branch)
- **Region**: Select the region closest to your Supabase PostgreSQL instance (e.g., Oregon, Frankfurt) to minimize database query latency.
- **Root Directory**: `.` (or project root if in a monorepo)
- **Build Command**:
  ```bash
  npm install
  ```
- **Start Command**:
  ```bash
  npm start
  ```
- **Health Check Path**:
  ```
  /health
  ```
  > Render pings this endpoint during zero-downtime rolling deploys. The `/health` endpoint is lightweight and verifies process responsiveness without database roundtrips.

---

### 2. Environment Variables

Configure the following environment variables in the Render Dashboard (**Environment** tab of your Web Service):

| Variable | Required | Example / Default | Description |
|---|:---:|---|---|
| `NODE_ENV` | Yes | `production` | Enables production error sanitization and optimized logging. |
| `PORT` | Yes (Auto) | Render injects `10000` | The backend binds to `process.env.PORT` (defaults to `3000` locally). |
| `HOST` | Recommended | `0.0.0.0` | IP interface to bind. `0.0.0.0` is required for Render container routing. |
| `DATABASE_URL` | Yes | `postgres://user:password@db.supabase.co:5432/postgres?sslmode=require` | Supabase PostgreSQL pooled or direct connection string with TLS/SSL enabled. |
| `DATABASE_SSL` | Optional | `true` | Explicitly enforces TLS for database connections (`true` by default in production). |
| `DATABASE_REJECT_UNAUTHORIZED` | Optional | `true` | Set to `false` only if Supabase self-signed certificates require relaxed verification. Default is `true`. |
| `DATABASE_POOL_MAX` | Optional | `20` | Maximum number of pooled database connections per container instance. |
| `DATABASE_POOL_IDLE_TIMEOUT_MS` | Optional | `10000` | Pool client idle cleanup threshold in milliseconds. |
| `DATABASE_POOL_CONN_TIMEOUT_MS` | Optional | `5000` | Connection acquisition timeout before failing. |
| `FRONTEND_ORIGINS` | Yes | `https://waste-monitoring.vercel.app,http://localhost:5173` | Comma-separated list of allowed frontend origins for CORS. |
| `CLERK_PUBLISHABLE_KEY` | Yes | `pk_live_...` | Clerk production publishable key for JWT verification. |
| `CLERK_SECRET_KEY` | Yes | `sk_live_...` | Clerk production secret key for backend API client and token validation. |
| `CLERK_WEBHOOK_SECRET` | Yes | `whsec_...` | Svix webhook secret configured in Clerk Dashboard for user sync events. |
| `ADMIN_EMAILS` | Yes | `admin@example.com,director@example.com` | Comma-separated list of authorized administrator emails for bootstrap elevation. |
| `SUPABASE_URL` | Optional | `https://<ref>.supabase.co` | Supabase project URL for Storage upload signing and DB management. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | `eyJhb...` | Supabase service role key for backend operations. |
| `STORAGE_BUCKET_URL` | Optional | `https://<ref>.supabase.co/storage/v1/object/public/waste-media` | Base URL of validated waste media storage. |
| `GEMINI_API_KEY` | Optional | `AIza...` | Google Gemini API key for automated waste classification proxy. |
| `BIN_INGEST_API_KEY` | Optional | `bin-secret-key-1234` | Shared API key for hardware IoT bin telemetry sensors. |
| `METRICS_TOKEN` | Required to expose metrics | `metrics-secret-token-1234` | Bearer token required for Prometheus scraping `/metrics`; without it, the endpoint returns `503`. |
| `REDIS_URL` | Optional | `rediss://default:pass@redis-host:6379` | Distributed Redis connection for multi-instance rate limiting. |
| `EMAIL_DELIVERY_ENABLED` | Optional | `false` | Set to `true` to enable outbound email notifications. |
| `RESEND_API_KEY` | Optional | `re_...` | API key for Resend email delivery. |
| `SMTP_HOST` | Optional | `smtp.mailgun.org` | Host for SMTP delivery fallback. |
| `SMTP_USER` | Optional | `postmaster@domain.com` | Username for SMTP delivery. |
| `SMTP_PASS` | Optional | `password` | Password for SMTP delivery. |
| `PUSH_DELIVERY_ENABLED` | Optional | `false` | Set to `true` to enable mobile push notification delivery. |
| `SHUTDOWN_TIMEOUT_MS` | Optional | `10000` | Grace period in milliseconds for draining inflight requests and DB pool before termination. |

---

### Manual Setup Steps Before First Launch

1. **Create Supabase Storage Bucket:**
   - Log into your Supabase Dashboard -> **Storage**.
   - Create a bucket named `waste-media`.
   - Toggle **Public bucket** to `ON` (or keep private and use signed read URLs).
   - Set Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
   - Max file size: `5MB`.
2. **Apply Database Migrations (001-015):**
   ```bash
   npm run migrate
   ```
   Ensures all 15 versioned migrations are applied, RLS is enabled on all 17 public tables, spatial indexes are built, and audit triggers are active.
3. **Configure Centralized Administrators:**
   Set `ADMIN_EMAILS="admin@example.com,director@example.com"` in Render and Clerk environment variables.
4. **Deploy Background Cron Tasks via render.yaml:**
   Render automatically provisions the two background jobs defined in `render.yaml`:
   - `job-sla`: Runs every 15 minutes (`*/15 * * * *`) executing `node src/jobs/sla.js`.
   - `job-retention`: Runs daily at 3:00 AM UTC (`0 3 * * *`) executing `node src/jobs/retention.js`.
5. **Verify Readiness:**
   Send a GET request to `/ready` to confirm PostgreSQL connectivity and pool initialization.

---

### 3. Database Migration Safety

- **Do Not Run Auto-Migrations on Startup**: The backend is configured not to run database migrations automatically on server startup to avoid connection exhaustion and concurrent migration conflicts during rolling deploys.
- **Run Migrations Deliberately**:
  Before deploying new application code that depends on database changes, check migration status and apply pending migrations via one-off commands or manual migration runner:
  ```bash
  npm run migrate:status
  npm run migrate
  ```
- **Checksum Verification**: The migration runner validates migration checksums against the `schema_migrations` table to detect file tampering or out-of-sequence changes.

---

## Part 2: Supabase Edge Functions Deployment (Target Architecture)

The system has been completely migrated to modular, Deno-compatible Supabase Edge Functions under `supabase/functions/`.

### 1. Migrated Edge Functions Directory

| Function Name | Entry Point | Route / Capability | Method(s) | Auth Boundary |
|---|---|---|---|---|
| `driver-assignment-details` | `supabase/functions/driver-assignment-details/index.ts` | Detailed view of driver's own assignment | `GET` | Driver only (strict ownership) |
| `driver-dashboard` | `supabase/functions/driver-dashboard/index.ts` | Driver collection assignments & summary stats | `GET` | Driver only |
| `assignments` | `supabase/functions/assignments/index.ts` | Assignment creation, listing, lifecycle (start/complete) | `GET`, `POST`, `PATCH` | Role-based (Admin/Supervisor/Driver) |
| `verification` | `supabase/functions/verification/index.ts` | Supervisor pending collection verification & approve/reject | `GET`, `PATCH` | Supervisor only (ward-isolated) |
| `reports` | `supabase/functions/reports/index.ts` | Waste report creation, listing, details & status update | `GET`, `POST`, `PATCH` | Public/Citizen/Supervisor/Admin |
| `wards` | `supabase/functions/wards/index.ts` | Wards reference data listing & details | `GET` | Public reference |
| `categories` | `supabase/functions/categories/index.ts` | Active waste categories reference data | `GET` | Public reference |
| `admin` | `supabase/functions/admin/index.ts` | Supervisor-to-ward assignments & atomic audit tracking | `GET`, `POST`, `DELETE` | Admin only |
| `clerk-webhook` | `supabase/functions/clerk-webhook/index.ts` | User lifecycle profile sync (`user.created`, `user.updated`, `user.deleted`) | `POST` | Svix signature verified |

---

### 2. Edge Function Secrets Configuration

Before deploying functions, set the required production secrets in your Supabase project using the Supabase CLI (`npx supabase`):

```bash
# Link local repository to your Supabase project (project ref: hcvvkufstsecrklodobo)
npx supabase link --project-ref hcvvkufstsecrklodobo

# Set production function secrets
npx supabase secrets set \
  DATABASE_URL="postgres://postgres:[YOUR-DB-PASSWORD]@db.hcvvkufstsecrklodobo.supabase.co:5432/postgres?sslmode=require" \
  FRONTEND_ORIGINS="https://waste-monitoring.vercel.app,http://localhost:5173" \
  CLERK_SECRET_KEY="sk_live_..." \
  CLERK_WEBHOOK_SECRET="whsec_..." \
  NODE_ENV="production"
```

Alternatively, secrets can be configured in the Supabase Dashboard under **Project Settings** > **Edge Functions** > **Secrets**.

---

### 3. Deploying Edge Functions

Deploy functions individually or in dependency order with `--no-verify-jwt`:

```bash
# Step 1: Deploy Reference Data Functions (Public / No side-effects)
npx supabase functions deploy wards --no-verify-jwt
npx supabase functions deploy categories --no-verify-jwt

# Step 2: Deploy Citizen & Reporting Functions
npx supabase functions deploy reports --no-verify-jwt

# Step 3: Deploy Driver Functions
npx supabase functions deploy driver-dashboard --no-verify-jwt
npx supabase functions deploy driver-assignment-details --no-verify-jwt

# Step 4: Deploy Lifecycle & Operational Functions
npx supabase functions deploy assignments --no-verify-jwt
npx supabase functions deploy verification --no-verify-jwt

# Step 5: Deploy Administration & Webhooks
npx supabase functions deploy admin --no-verify-jwt
npx supabase functions deploy clerk-webhook --no-verify-jwt
```

> **Why `--no-verify-jwt`?**
> Supabase Edge Functions gateway by default expects Supabase Auth JWTs. Since this system uses Clerk for identity authentication, `--no-verify-jwt` passes the incoming Clerk Bearer token to the Edge Function, where `_shared/auth.ts` cryptographically validates it and resolves the authoritative PostgreSQL database profile.

---

### 4. Clerk Webhook Configuration for Edge Functions

1. Navigate to **Clerk Dashboard** > **Webhooks** > **Add Endpoint**.
2. Set the **Endpoint URL** to:
   ```
   https://hcvvkufstsecrklodobo.supabase.co/functions/v1/clerk-webhook
   ```
3. Subscribe to the events:
   - `user.created`
   - `user.updated`
   - `user.deleted`
4. Copy the generated signing secret (`whsec_...`) and configure it via `npx supabase secrets set CLERK_WEBHOOK_SECRET="whsec_..."`.

---

### 5. Post-Deployment Smoke Tests

Once deployed, perform the following remote smoke tests against the live endpoints:

#### 5.1 Public Reference Data Check
```bash
curl -i "https://hcvvkufstsecrklodobo.supabase.co/functions/v1/wards"
curl -i "https://hcvvkufstsecrklodobo.supabase.co/functions/v1/categories"
```
**Expected Response:** `HTTP/1.1 200 OK` with JSON array of wards/categories.

#### 5.2 Unauthenticated Access Rejection
```bash
curl -i "https://hcvvkufstsecrklodobo.supabase.co/functions/v1/driver-dashboard"
```
**Expected Response:** `HTTP/1.1 401 Unauthorized`.

#### 5.3 CORS Preflight Verification
```bash
curl -i -X OPTIONS "https://hcvvkufstsecrklodobo.supabase.co/functions/v1/reports" \
  -H "Origin: https://waste-monitoring.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Authorization,Content-Type"
```
**Expected Response:** `HTTP/1.1 204 No Content` with `Access-Control-Allow-Origin: https://waste-monitoring.vercel.app`.

---

### 6. Rollback Procedures

- **Edge Functions**: Deploy previous commit or revision using `git checkout <commit> && npx supabase functions deploy <function-name> --no-verify-jwt`.
- **Backend Fallback**: The Express backend remains fully operational. Frontend clients can switch their `VITE_API_BASE_URL` back to the Express endpoint at any time without database downtime.
