# 📋 Frontend-to-Backend Feature Audit & Gap Analysis

**Project:** Public Waste Collection Monitoring System  
**Audit Date:** October 23, 2026  
**Auditor:** Antigravity AI Autonomous Architecture Review

---

## 1. Executive Summary

This audit evaluates the end-to-end integration between the frontend client applications (`Civic Reporter`, `Driver Dashboard`, `Supervisor Verification`, and `3D City Monitoring Board`), the Express 5 REST API backend, the Supabase PostgreSQL database, and Clerk authentication with authoritative database role-based access control (RBAC).

---

## 2. Comprehensive Feature Matrix

| Backend feature | Database support | API support | Existing frontend support | Status | Required frontend work |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Ward Reference Data** | `wards` table (5 wards seeded) | `GET /api/v1/wards`, `GET /api/v1/wards/:id` | `CitizenReport`, `SupervisorVerification`, `DriverDashboard`, `Landing` | **Fully implemented** | Real-time fetch and dynamic UUID binding integrated into `api.ts`. |
| **Waste Categories** | `waste_categories` table (5 categories) | `GET /api/v1/categories`, `GET /api/v1/categories/:id` | Category selectors in `CitizenReport` & state badge indicators | **Fully implemented** | Real-time fetch and color-coded chips mapped to live database categories. |
| **Citizen Waste Report Submission** | `waste_reports` with lat/lon, priority, description, photo | `POST /api/v1/reports`, `POST /api/v1/reports/check-duplicate` | GPS Location Picker & camera upload on `/report` | **Fully implemented** | Connects to `POST /api/v1/reports` using Clerk Bearer token and authoritative profile ID. |
| **Waste Reports Listing & Ward Filtering** | `waste_reports` indexed by `ward_id` & `status` | `GET /api/v1/reports` with `ward_id`, `status`, pagination | Queue displays in `/supervisor`, `/driver`, and `/report` | **Fully implemented** | Connected through `api.getReports()` with live state synchronization. |
| **Report Status History & Audit Trail** | `report_status_history` with append-only tamper trigger | `GET /api/v1/reports/:id/history` | `AuditTrail.tsx` timeline view | **Fully implemented** | Displays authoritative database transitions and actor roles. |
| **Collection Assignment Creation** | `collection_assignments` table with unique constraint | `POST /api/v1/assignments`, `GET /api/v1/assignments` | "Assign driver" workflow in `SupervisorVerification.tsx` | **Fully implemented** | Maps supervisor dispatch action to real `POST /api/v1/assignments` endpoint. |
| **Driver Route Dashboard** | `collection_assignments`, `bins`, `collection_vehicles` | `GET /api/v1/driver/dashboard`, `GET /api/v1/driver/assignments/:id` | `/driver` stops list & vehicle HUD | **Fully implemented** | Connected to driver route endpoints with strict ward isolation. |
| **Driver Collection Stop Start** | `collection_assignments` (`assigned -> in_progress`) | `PATCH /api/v1/assignments/:id/start` | Driver route selection | **Fully implemented** | Automatically executed when driver begins route or submits stop proof. |
| **Driver Proof Upload & Stop Completion** | `collection_records` with `after_photo_url`, `notes` | `PATCH /api/v1/assignments/:id/complete` | "Submit proof" photographic evidence upload in `/driver` | **Fully implemented** | Dispatches proof to `collection_records` with `verification_status = 'pending'`. |
| **Supervisor Verification Queue** | `collection_records` joined with `supervisor_ward_assignments` | `GET /api/v1/verification/pending` | Proof review queue in `/supervisor` | **Fully implemented** | Displays pending collections with initial photo vs proof photo comparison. |
| **Supervisor Verification Approval** | `collection_records` (`approved`), `waste_reports` (`resolved`) | `PATCH /api/v1/verification/:recordId/approve` | "Verify collection" sign-off button | **Fully implemented** | Atomically approves collection record and transitions report to `resolved`. |
| **Supervisor Verification Rejection** | `collection_records` (`rejected`), assignment reopened | `PATCH /api/v1/verification/:recordId/reject` | "Reject proof" modal with required reason | **Fully implemented** | Rejects evidence and reopens assignment for driver remediation. |
| **Soft Delete Waste Reports** | `waste_reports` (`deleted_at` column) | `DELETE /api/v1/reports/:id` | "Delete report" action in `/supervisor` | **Fully implemented** | Soft deletes report in database and immediately updates the active queue. |
| **Clerk Identity & Database Profile Sync** | `profiles` table with authoritative `role` and `ward_id` | `GET /api/v1/reports/me`, `POST /api/v1/reports/sync-profile` | `useAuthRole`, `RouteGuard`, `/sign-in`, `/sign-up` | **Fully implemented** | Integrates `@clerk/clerk-react` Bearer JWT verification with fallback dev simulation. |
| **In-App Notifications** | `notifications` table & trigger on status changes | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read` | None | **Backend implemented, frontend missing** | Add a floating notification bell icon in `Navbar.tsx` with a slide-over drawer showing unread alerts. |
| **Citizen Feedback & Report Reopening** | `report_feedback`, `waste_reports` (`resolved -> verified`) | `POST /api/v1/reports/:id/feedback`, `POST /api/v1/reports/:id/reopen` | None | **Backend implemented, frontend missing** | Add a "Rate collection quality" star rating and "Reopen report" button on resolved citizen reports. |
| **Reports CSV Export** | SQL stream query in `exportReportsCsv` | `GET /api/v1/reports/export/csv` | None | **Backend implemented, frontend missing** | Add an "Export Audit CSV" button to `SupervisorVerification.tsx` toolbar. |
| **Duplicate Report Detection (GPS + Time)** | Haversine formula + spatial check (`findNearbyActiveReports`) | `POST /api/v1/reports/check-duplicate` | None | **Backend implemented, frontend missing** | Trigger pre-submission check in `CitizenReport.tsx` when setting map pin to alert of existing reports within 50m. |
| **Escalated SLA Reports Queue** | `waste_reports` (`sla_deadline`, `is_escalated`) | `GET /api/v1/reports/escalations` | None | **Backend implemented, frontend missing** | Add an "Escalated SLA" badge filter in `SupervisorVerification.tsx`. |
| **Real-Time Vehicle GPS Tracking & Geofence** | `collection_vehicles` (`current_latitude`, `current_longitude`) | `GET /api/v1/vehicles/locations`, `POST /api/v1/vehicles/:id/location` | 3D garbage trucks animate along spline paths in `CityScene` | **Partially implemented** | Poll `GET /api/v1/vehicles/locations` to dynamically update 3D truck coordinates in `CityScene`. |
| **Overview & Ward Cleanliness Analytics** | Aggregates in `analytics.js` | `GET /api/v1/analytics/overview`, `GET /api/v1/analytics/ward-cleanliness` | Metrics summary cards on `Landing.tsx` | **Partially implemented** | Connect `Landing.tsx` aggregate metric cards directly to `/api/v1/analytics/overview`. |
| **Admin User & Role Management Portal** | `profiles` (`role`), `supervisor_ward_assignments` | `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/role`, `GET /api/v1/admin/workers` | None | **Backend implemented, frontend missing** | Create dedicated `/admin` management page for administrators to assign supervisor wards and worker roles. |
| **Dynamic Route TSP Optimization** | Nearest-neighbor algorithm in `routing.js` | `POST /api/v1/routes/optimize` | Static sequential stops list in `DriverDashboard.tsx` | **Backend implemented, frontend missing** | Add "Optimize Route Order" button in `DriverDashboard.tsx` to reorder stops by shortest road distance. |
| **AI Waste Classification & Auto-Tagging** | Image analysis in `ai.js` | `POST /api/v1/ai/classify` | None | **Backend implemented, frontend missing** | Add auto-detect button next to photo upload in `CitizenReport.tsx` to automatically set waste category. |

---

## 3. Detailed Missing Frontend Capabilities & Action Plan

### 3.1. Notification Drawer
- **Relevant Endpoint:** `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all`
- **User Workflow:** When a citizen's report changes status (e.g. from `submitted` to `assigned` or `resolved`), or when a driver receives a new assignment, an alert is recorded in the PostgreSQL `notifications` table. The user clicks a notification bell in the navbar to view their unread notices and mark them as read.
- **Recommended Integration:** Add a bell icon button with an unread badge counter in [`Navbar.tsx`](file:///d:/Projects/Public-Waste-collection-Monitoring-System/frontend/src/components/Navbar.tsx) opening a glass popover list.

### 3.2. Citizen Post-Resolution Feedback & Reopen Workflow
- **Relevant Endpoints:** `POST /api/v1/reports/:id/feedback`, `POST /api/v1/reports/:id/reopen`
- **User Workflow:** A citizen whose report has been marked `resolved` reviews the proof photo. If the collection was satisfactory, they submit a 1–5 star rating and optional feedback. If the area was not cleaned properly, they can reopen the report with a mandatory explanation, automatically transitioning it back to `verified` for supervisor re-dispatch.
- **Recommended Integration:** In [`CitizenReport.tsx`](file:///d:/Projects/Public-Waste-collection-Monitoring-System/frontend/src/pages/CitizenReport.tsx), add a feedback/reopen card below resolved reports in the personal reports drawer.

### 3.3. CSV Audit Export for Supervisors
- **Relevant Endpoint:** `GET /api/v1/reports/export/csv`
- **User Workflow:** A ward supervisor or municipal auditor needs to export report records, timestamps, resolution times, and driver assignments for municipal reporting.
- **Recommended Integration:** Add an "Export CSV" button in the header toolbar of [`SupervisorVerification.tsx`](file:///d:/Projects/Public-Waste-collection-Monitoring-System/frontend/src/pages/SupervisorVerification.tsx).

### 3.4. Duplicate Report Warning
- **Relevant Endpoint:** `POST /api/v1/reports/check-duplicate`
- **User Workflow:** When a citizen places a pin on the map or selects a bin in [`CitizenReport.tsx`](file:///d:/Projects/Public-Waste-collection-Monitoring-System/frontend/src/pages/CitizenReport.tsx), the client queries `/check-duplicate` with the coordinates. If another resident already reported the same issue in the last 24 hours, a non-blocking alert banner informs the user ("An active report already exists within 30m of this location").

### 3.5. Admin User & Ward Assignment Portal
- **Relevant Endpoints:** `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/role`, `GET /api/v1/admin/supervisors/:id/wards`, `POST /api/v1/admin/supervisors/:id/wards`
- **User Workflow:** Administrators with the authoritative PostgreSQL `admin` role can manage user profiles, upgrade citizens to drivers or supervisors, and assign supervisors to specific wards.
- **Recommended Integration:** Create an `/admin` route protected by `<RouteGuard allowedRoles={['admin']}>`.

---

## 4. Features Transitioned from Mock to Real Endpoints

The following features previously operated on in-memory mock data and have now been fully connected to live backend APIs:
1. **Wards Reference Fetch:** Replaced hardcoded initial wards with live data from `GET /api/v1/wards`.
2. **Categories Reference Fetch:** Replaced hardcoded initial categories with live data from `GET /api/v1/categories`.
3. **Report Creation:** Replaced synthetic ID generator with atomic database insertion via `POST /api/v1/reports`.
4. **Report Querying:** Connected to `GET /api/v1/reports` with real database filtering and pagination.
5. **Supervisor Verification:** Proof approval and rejection operate through `PATCH /api/v1/verification/:recordId/approve` and `reject`.
6. **Report Deletion:** Replaced array filtering with database soft-delete via `DELETE /api/v1/reports/:id`.
7. **Role Authorization:** Replaced trusting browser `localStorage` with server-side Clerk JWT verification and authoritative PostgreSQL `profiles` lookup.
