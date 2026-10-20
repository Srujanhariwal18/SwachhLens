# Production Deployment & Hosting Guide

This document outlines the deployment configuration, environment variables, health verification, and smoke tests for the **Public Waste Collection Monitoring System** across:
1. **Render Web Service** (Express backend)
2. **Supabase Edge Functions** (Serverless vertical slices)

---

## Part 1: Render Production Deployment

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
| `FRONTEND_ORIGINS` | Yes | `https://waste-monitoring.vercel.app,https://admin.waste-monitoring.com` | Comma-separated list of allowed frontend origins for CORS. No wildcard `*` with credentials. |
| `CLERK_PUBLISHABLE_KEY` | Yes | `pk_live_...` | Clerk production publishable key for JWT verification. |
| `CLERK_SECRET_KEY` | Yes | `sk_live_...` | Clerk production secret key for backend API client and token validation. |
| `CLERK_WEBHOOK_SECRET` | Yes | `whsec_...` | Svix webhook secret configured in Clerk Dashboard for user sync events. |
| `SHUTDOWN_TIMEOUT_MS` | Optional | `10000` | Grace period in milliseconds for draining inflight requests and DB pool before termination. |

> **Security Note:** Never commit live secrets or `.env` files to source control. Use Render's Secret Files or Environment Variables UI.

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

### 4. Clerk Webhook Configuration

Clerk requires a publicly reachable HTTPS endpoint to deliver user lifecycle events (`user.created`, `user.updated`, `user.deleted`).

1. Once Render provisions your service, copy your service's public HTTPS URL:
   ```
   https://<your-service-name>.onrender.com
   ```
2. Navigate to your **Clerk Dashboard** > **Webhooks** > **Add Endpoint**.
3. Set the **Endpoint URL** to:
   ```
   https://<your-service-name>.onrender.com/api/v1/webhooks/clerk
   ```
4. Subscribe to the following events:
   - `user.created`
   - `user.updated`
   - `user.deleted`
5. Copy the generated **Signing Secret** (`whsec_...`) and save it as `CLERK_WEBHOOK_SECRET` in your Render Environment Variables.

---

### 5. Post-Deployment Smoke Tests (Render Backend)

Once Render marks the deployment **Live**, perform the following smoke tests using `curl`:

#### 5.1 Process Health Check
```bash
curl -i https://<your-service-name>.onrender.com/health
```

#### 5.2 Database Readiness Check
```bash
curl -i https://<your-service-name>.onrender.com/ready
```

#### 5.3 CORS Preflight Verification
```bash
curl -i -X OPTIONS https://<your-service-name>.onrender.com/api/v1/auth/me \
  -H "Origin: https://waste-monitoring.vercel.app" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: Authorization,Content-Type"
```

#### 5.4 Protected Endpoint Authentication Check
```bash
curl -i https://<your-service-name>.onrender.com/api/v1/auth/me
```

---

### 6. Zero-Downtime Rollbacks & Troubleshooting

- **Rollbacks**: If an issue occurs post-deploy, use Render's **Deploys** tab to immediately roll back to the previously passing build artifact.
- **Log Inspection**: Inspect runtime logs directly from the Render dashboard log stream. Sensitive query strings, passwords, and tokens are redacted by application middleware.
- **Graceful Shutdown**: When Render restarts or deploys a new container, it sends `SIGTERM`. The application allows up to 10 seconds (`SHUTDOWN_TIMEOUT_MS`) to finish serving in-flight requests and close the database pool cleanly before exiting.

---

## Part 2: Supabase Edge Functions Deployment

The project is progressively migrating toward a Supabase-only hosted architecture without disrupting the existing Express backend. The first migrated vertical slice is `driver-assignment-details`.

### 1. Migrated Vertical Slices

| Route / Capability | Express Endpoint | Supabase Edge Function |
|---|---|---|
| Driver Assignment Details | `GET /api/v1/driver/assignments/:assignmentId` | `GET https://<project-ref>.supabase.co/functions/v1/driver-assignment-details/<assignmentId>` |

### 2. Edge Function Secrets Configuration

Before deploying functions, set the required production secrets in your Supabase project:

```bash
# Link local repository to your Supabase project
supabase link --project-ref <your-project-ref>

# Set production function secrets
supabase secrets set \
  DATABASE_URL="postgres://postgres:[YOUR-DB-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres?sslmode=require" \
  FRONTEND_ORIGINS="https://waste-monitoring.vercel.app,http://localhost:5173" \
  CLERK_SECRET_KEY="sk_live_..." \
  NODE_ENV="production"
```

Alternatively, secrets can be configured in the Supabase Dashboard under **Project Settings** > **Edge Functions** > **Secrets**.

### 3. Deploying the Edge Function

Deploy the function using the Supabase CLI with `--no-verify-jwt`:

```bash
supabase functions deploy driver-assignment-details --no-verify-jwt
```

> **Why `--no-verify-jwt`?**
> Supabase Edge Functions gateway by default expects Supabase Auth JWTs. Since this system uses Clerk for authentication, `--no-verify-jwt` allows incoming Clerk Bearer tokens through to the Edge Function, where the function cryptographically validates them using Clerk's backend verifier.

### 4. Post-Deployment Smoke Tests (Supabase Edge Function)

Test the deployed function using `curl`:

#### 4.1 CORS Preflight Check
```bash
curl -i -X OPTIONS "https://<your-project-ref>.supabase.co/functions/v1/driver-assignment-details" \
  -H "Origin: https://waste-monitoring.vercel.app" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: Authorization,Content-Type"
```
**Expected Response:** `HTTP/1.1 204 No Content` with `Access-Control-Allow-Origin: https://waste-monitoring.vercel.app`.

#### 4.2 Unauthenticated Request Rejection
```bash
curl -i "https://<your-project-ref>.supabase.co/functions/v1/driver-assignment-details/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
```
**Expected Response:** `HTTP/1.1 401 Unauthorized` with `{"status":"error","message":"Authentication required. Valid authenticated credentials are required."}`.

#### 4.3 Authorized Driver Details Retrieval
```bash
curl -i "https://<your-project-ref>.supabase.co/functions/v1/driver-assignment-details/<assignment-uuid>" \
  -H "Authorization: Bearer <clerk-session-token>" \
  -H "Origin: https://waste-monitoring.vercel.app"
```
**Expected Response:** `HTTP/1.1 200 OK` with `status: "success"` and assignment payload.

#### 4.4 Driver Ownership Isolation Check
```bash
# Invoking with a driver token that does NOT own the assignment
curl -i "https://<your-project-ref>.supabase.co/functions/v1/driver-assignment-details/<other-driver-assignment-uuid>" \
  -H "Authorization: Bearer <driver2-clerk-token>"
```
**Expected Response:** `HTTP/1.1 404 Not Found` with `{"status":"error","message":"Collection assignment not found"}`.
