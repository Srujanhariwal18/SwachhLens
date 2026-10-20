# ECO-WATCH — Backend, Database & Authentication System Documentation

> **System Overview:** ECO-WATCH Public Waste Collection Monitoring System  
> **Repository:** [Public-Waste-collection-Monitoring-System](https://github.com/Srujanhariwal18/Public-Waste-collection-Monitoring-System)  
> **Production Branch:** `main` (Commit `d9205ce`)  
> **Scope:** Backend Services (Express Fallback + Supabase Edge Functions), PostgreSQL Database Schema & Migrations, Clerk Authentication, and Security Architecture. *(Frontend UI and client presentation excluded)*

---

## 1. Architectural Architecture

The ECO-WATCH backend is structured as a cloud-native, serverless-first system backed by managed PostgreSQL, with an Express.js local server acting as a development and testing fallback:

```
                          ┌───────────────────────────┐
                          │   Clerk Auth Provider     │
                          │   (JWTs & Svix Webhooks)  │
                          └─────────────┬─────────────┘
                                        │
           Bearer JWT (Authorization)   │ Signed Webhook (svix-signature)
                                        ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                    Backend Ingestion & API Layer                          │
│                                                                           │
│   ┌─────────────────────────────────┐   ┌─────────────────────────────┐   │
│   │   Supabase Edge Functions       │   │  Express.js Development API │   │
│   │   (Deno / Serverless APIs)      │   │  (Node.js / Local Fallback) │   │
│   │                                 │   │                             │   │
│   │ • /functions/v1/reports         │   │ • /api/v1/reports           │   │
│   │ • /functions/v1/assignments     │   │ • /api/v1/assignments       │   │
│   │ • /functions/v1/driver-dashboard│   │ • /api/v1/driver/dashboard  │   │
│   │ • /functions/v1/verification    │   │ • /api/v1/verification      │   │
│   │ • /functions/v1/admin           │   │ • /api/v1/admin             │   │
│   │ • /functions/v1/clerk-webhook   │   │ • /api/v1/webhooks/clerk    │   │
│   └────────────────┬────────────────┘   └──────────────┬──────────────┘   │
└────────────────────┼───────────────────────────────────┼──────────────────┘
                     │                                   │
                     └─────────────────┬─────────────────┘
                                       │ Connection Pooler (pg / postgres)
                                       ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                 Supabase PostgreSQL 15 Database Schema                    │
│                                                                           │
│  • profiles (Source of Truth for User Identity & RBAC)                    │
│  • wards & supervisor_ward_assignments (Multi-Ward Boundary Control)      │
│  • waste_reports & waste_report_history (Audit Trail & State Machine)     │
│  • assignments & collection_records (Dispatch, Pickup & Evidence Photos)  │
│  • categories, bins & vehicles (Master Municipal Reference Data)          │
│  • supervisor_ward_assignment_history (Immutable Trigger-Enforced Audit)  │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Authentication & Authorization Architecture

### 2.1 Role-Based Access Control (RBAC) Matrix
The application enforces strict server-side authorization. Roles are stored authoritatively in the PostgreSQL `profiles` table:

| Role | Permissions | Access Scope |
| :--- | :--- | :--- |
| **Citizen** | Report public waste, view own submitted reports, view reference data. | Restricted to records where `reporter_id = user.id`. |
| **Driver** | View assigned dispatch tasks, update assignment status (`assigned` ➔ `in_progress` ➔ `completed`), submit completion photo evidence. | Restricted to assignments where `driver_id = user.id`. (Accessing another driver's task returns `404 Not Found`). |
| **Supervisor** | Triage incoming reports, assign collection staff, approve or reject collection records. | Restricted to municipal wards explicitly linked in `supervisor_ward_assignments` (unassigned wards return `403 Forbidden`). |
| **Admin** | Full system oversight, manage supervisor-ward mappings, view all personnel (`/admin/workers`), resolve cross-ward disputes. | Global administrative access across all wards and records. |

### 2.2 Role Escalation Hardening
- **Token Verification:** Every request header (`Authorization: Bearer <token>`) is validated against Clerk's public cryptographic keys using `@clerk/backend`.
- **Self-Elevation Prevention:** In `POST /reports/sync-profile`, client-supplied request bodies (e.g. `{ "email": "srujanhariwal464@gmail.com" }`) **cannot** elevate privileges. Admin role is granted **only** if the email is present in the cryptographic Clerk token claims (`verifiedEmail`) or via a signed Clerk webhook.
- **Webhook Signature Verification:** `POST /webhooks/clerk` strictly validates `svix-id`, `svix-timestamp`, and `svix-signature` using `CLERK_WEBHOOK_SECRET`. Unsigned or expired requests are rejected with `400 Bad Request`.
- **Designated Administrator:** `srujanhariwal464@gmail.com` is configured in `ADMIN_EMAILS` for administrative role resolution upon cryptographic verification.

---

## 3. Database Schema & Migration Registry

All schema changes are additive, strictly ordered, and located in `migrations/`:

| Migration | Purpose & Key Schema Definitions |
| :--- | :--- |
| **`001_create_schema_migrations.sql`** | Tracking table `schema_migrations` ensuring idempotent execution of migration files. |
| **`002_create_wards_table.sql`** | Table `wards`: `id (UUID PK)`, `ward_number (INT UNIQUE)`, `name`, `boundary_geojson (GEOMETRY/JSONB)`. |
| **`003_create_profiles_table.sql`** | Table `profiles`: Authoritative identity table. `id (UUID PK)`, `clerk_user_id (TEXT UNIQUE)`, `email (UNIQUE)`, `full_name`, `role (CHECK: 'citizen', 'driver', 'supervisor', 'admin')`, `ward_id (FK)`, `is_active (BOOLEAN)`. |
| **`004_add_ward_supervisor_fk.sql`** | Adds foreign key relationship between `wards.supervisor_id` and `profiles.id`. |
| **`005_create_categories_and_bins.sql`** | Tables `categories` (waste classification) and `bins` (physical municipal public waste bins with geolocation coordinates). |
| **`006_create_vehicles_table.sql`** | Table `vehicles`: Sanitation trucks, registration numbers, capacity, and operational status. |
| **`007_create_waste_reports_and_history.sql`** | Table `waste_reports`: `id`, `reporter_id (FK)`, `ward_id (FK)`, `category_id (FK)`, `latitude`, `longitude`, `photo_url`, `status (CHECK: 'submitted', 'verified', 'in_progress', 'resolved', 'rejected')`, `priority`. Table `waste_report_history`: Immutable status transition audit log. |
| **`008_create_assignments_and_records.sql`** | Table `assignments`: Driver task dispatch linking `driver_id`, `vehicle_id`, and `report_id` or `bin_id`. Table `collection_records`: Verification evidence with `after_photo_url`, `status ('pending', 'approved', 'rejected')`, and verification timestamps. |
| **`009_create_notifications_and_triggers.sql`** | Table `notifications`: In-app event alerts with triggers for automatic status change notifications. |
| **`010_create_supervisor_ward_assignments.sql`** | Junction table `supervisor_ward_assignments` supporting many-to-many relationships between supervisors and municipal wards. |
| **`011_create_supervisor_ward_assignment_history.sql`** | Table `supervisor_ward_assignment_history`: Append-only audit table with database trigger prohibiting `UPDATE` or `DELETE` operations. |

---

## 4. Backend API Contract & Endpoints

### 4.1 Reports API (`/functions/v1/reports` & `/api/v1/reports`)

- **`GET /reports/me`**
  - **Auth:** Any authenticated user.
  - **Response `200`:** Current user's PostgreSQL profile object (`id`, `clerk_user_id`, `email`, `role`, `ward_id`).

- **`POST /reports/sync-profile`**
  - **Auth:** Authenticated Clerk user.
  - **Behavior:** Idempotently establishes profile (`ON CONFLICT (clerk_user_id) DO UPDATE`).
  - **Security:** Evaluates `verifiedEmail` from token claims against `ADMIN_EMAILS`. Unverified body emails default to `citizen`.

- **`POST /reports`**
  - **Auth:** Citizen / Authenticated user.
  - **Payload:** `{ "category_id": UUID, "latitude": FLOAT, "longitude": FLOAT, "description": STRING, "photo_url": STRING, "ward_id": UUID }`
  - **Validation:** Enforces valid coordinates and existing ward mapping. Status initializes to `'submitted'`.

- **`GET /reports`**
  - **Query Params:** `reporter_id`, `ward_id`, `category_id`, `status`, `priority`, `page`, `limit`.
  - **Behavior:** Citizens are isolated to their own records when `reporter_id` is supplied.

- **`PATCH /reports/:id/status`**
  - **Auth:** Supervisor / Admin.
  - **Allowed Transitions:** `submitted` ➔ `verified` ➔ `in_progress` ➔ `resolved`. Invalid transitions reject with `422 Unprocessable Entity`.

---

### 4.2 Assignments API (`/functions/v1/assignments` & `/api/v1/assignments`)

- **`POST /assignments`**
  - **Auth:** Supervisor / Admin.
  - **Payload:** `{ "driver_id": UUID, "vehicle_id": UUID, "report_id": UUID, "bin_id": UUID, "priority": STRING }`
  - **Behavior:** Atomically creates assignment, transitions associated report to `'in_progress'`, and notifies assigned driver.

- **`PATCH /assignments/:id/start`**
  - **Auth:** Assigned Driver only.
  - **Behavior:** Transitions status to `'in_progress'`.

- **`PATCH /assignments/:id/complete`**
  - **Auth:** Assigned Driver only.
  - **Payload:** `{ "after_photo_url": STRING, "notes": STRING }`
  - **Behavior:** Requires `after_photo_url`. Updates assignment to `'completed'` and creates a `collection_records` entry in `'pending'` state for supervisor review.

---

### 4.3 Driver Dashboard API (`/functions/v1/driver-dashboard` & `/api/v1/driver/dashboard`)

- **`GET /driver-dashboard`**
  - **Auth:** Driver only (Supervisor/Admin rejected with `403 Forbidden`).
  - **Response `200`:** Returns summary statistics (`total_assigned`, `pending_pickups`, `completed_today`) and paginated list of assigned tasks with pickup coordinates.

---

### 4.4 Verification API (`/functions/v1/verification` & `/api/v1/verification`)

- **`GET /verification/pending`**
  - **Auth:** Supervisor / Admin.
  - **Behavior:** Returns collection records awaiting verification. For supervisors, filters strictly by their assigned wards from `supervisor_ward_assignments`.

- **`PATCH /verification/:recordId/approve`**
  - **Auth:** Authorized Supervisor / Admin.
  - **Behavior:** Marks record `'approved'`, transitions linked report to `'resolved'`, and records audit metadata.

- **`PATCH /verification/:recordId/reject`**
  - **Auth:** Authorized Supervisor / Admin.
  - **Payload:** `{ "rejection_reason": STRING }`
  - **Behavior:** Requires non-empty reason. Marks record `'rejected'`, reverts report status to pending action, and logs rejection history.

---

### 4.5 Administration API (`/functions/v1/admin` & `/api/v1/admin`)

- **`GET /admin/workers`**
  - **Auth:** Admin only (`role = 'admin'`).
  - **Response `200`:** Lists all operational personnel (`role IN ('driver', 'supervisor')`), their contact numbers, and assigned wards.

- **`GET /admin/supervisors/:supervisorId/wards`**
  - **Auth:** Admin only.
  - **Response `200`:** Returns array of wards assigned to the specified supervisor.

- **`POST /admin/supervisors/:supervisorId/wards`**
  - **Payload:** `{ "ward_id": UUID }`
  - **Behavior:** Atomically inserts junction record and appends to `supervisor_ward_assignment_history`. Rejects duplicates with `409 Conflict`.

- **`DELETE /admin/supervisors/:supervisorId/wards/:wardId`**
  - **Behavior:** Atomically deletes junction record and logs removal in immutable history table.

---

### 4.6 Clerk Webhook Handler (`/functions/v1/clerk-webhook` & `/api/v1/webhooks/clerk`)

- **`POST /webhooks/clerk`**
  - **Validation:** Verifies Svix headers (`svix-id`, `svix-timestamp`, `svix-signature`) using `CLERK_WEBHOOK_SECRET`.
  - **Events Handled:**
    - `user.created`: Inserts into `profiles`. If email matches `ADMIN_EMAILS`, sets `role = 'admin'`; otherwise sets `role = 'citizen'`.
    - `user.updated`: Updates contact details (`full_name`, `phone_number`, `email`) while strictly preserving existing `role` and `ward_id`.
    - `user.deleted`: Performs soft deactivation (`is_active = FALSE`). Prohibits hard delete to maintain foreign key integrity on historical reports.

---

## 5. Photo Storage & Evidence Verification

1. **Storage References:** The database stores persistent URLs in `waste_reports.photo_url` and `collection_records.after_photo_url`.
2. **File Size & Type Constraints:**
   - Maximum upload size: **5 MB**.
   - Permitted MIME types: `image/jpeg`, `image/png`, `image/webp`.
3. **Evidence Lifecycle:** Evidence photos submitted by drivers during pickup completion (`/assignments/:id/complete`) remain locked to the collection record and are verified before supervisor sign-off.

---

## 6. Automated Test Suites & Validation

All tests are verified and run directly via Node.js native test runner:

### 6.1 Test Summary
- **Backend Unit & Integration Tests:** **333 passed / 0 failed** (`npm test`)
- **Supabase Edge Function Tests:** **69 passed / 0 failed** (`npm run test:edge`)
- **Persistence & Secret Leakage Tests:** **6 passed / 0 failed** (`node --test tests/noMockDataAndRealPersistence.test.js`)
- **Total Test Count:** **408 passing tests** across 76 suites.

### 6.2 Key Test Suites
- `tests/webhooks.test.js`: Svix signature verification, payload parsing, email fallback, idempotency, and admin provisioning.
- `tests/supabaseWebhooks.test.js`: Deno Edge Function webhook tests.
- `tests/supabaseUserProfilesAndWorkers.test.js`: Profile retrieval, role escalation security tests, and admin worker management.
- `tests/wardAuthorization.test.js`: Multi-ward boundary checks and supervisor permissions.
- `tests/assignments.test.js`: Driver task workflow and completion evidence validation.
- `tests/verification.test.js`: Supervisor approval/rejection state transitions and conflict detection.

---

## 7. Environment Variables & Configuration

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Server-Side | PostgreSQL connection string with SSL configuration. |
| `CLERK_SECRET_KEY` | Server-Side | Secret key for verifying Clerk JWTs on Express server. |
| `CLERK_WEBHOOK_SECRET` | Server-Side | Svix webhook secret for validating inbound Clerk webhooks. |
| `SUPABASE_URL` | Edge Functions | Supabase project instance URL (`https://hcvvkufstsecrklodobo.supabase.co`). |
| `SUPABASE_ANON_KEY` | Edge Functions | Public anonymous key for edge invocation. |
| `SUPABASE_SERVICE_ROLE_KEY`| Edge Functions | Elevated key for administrative database operations (never exposed). |
| `ALLOWED_ORIGINS` | Edge / Server | Permitted CORS origins for API requests (`http://localhost:5173`, etc.). |

---

## 8. Deployment & CI/CD Pipeline

The backend CI pipeline is defined in `.github/workflows/ci.yml`:
- **Triggers:** Push to `main`, `feature/**`, and pull requests to `main`.
- **Environment:** Node.js 24 with package caching.
- **Jobs:**
  1. Installs backend dependencies (`npm ci`).
  2. Runs Supabase Edge Function test suite (`npm run test:edge`).
  3. Runs complete backend unit and integration tests (`npm test`).
  4. Enforces least-privilege permissions and zero credential logging.
