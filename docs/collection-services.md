# Collection services

## Deploy and verify

1. Use Node 24 and PostgreSQL 15 or newer. Install dependencies with `npm ci --prefix backend` and `npm ci --prefix frontend`. Use a staging database first. Back up existing data before changing a hosted database.
2. Set `DATABASE_URL` in the backend environment and run `npm run migrate` from the repository root using a direct or session-pooled PostgreSQL connection. Use the runner so historical migration 027 can handle installations without the legacy view. The original checksum files remain unchanged. Migration 030 adds optional measurements, a category timestamp, delivery and refresh tables, a collection summary view and triggers.
3. Set `FRONTEND_ORIGINS` to the frontend origin. For local development set frontend `VITE_API_URL=/api/v1`, `VITE_BACKEND_URL=http://127.0.0.1:5000` and `VITE_USE_MOCK=false` to avoid the hosted API. Configure matching Clerk keys or leave both sides on local sessions. Configure `ADMIN_EMAIL` for the administrator.
4. Start Express with `npm start` and Vite with `npm run dev:frontend` in separate terminals. Verify `/ready`. Run `npm test`, `npm run test:frontend` and `npm run build` from the root. Backend integration tests create isolated PGlite databases and run the migrations. They do not require a hosted database.
5. For an existing Edge deployment, deploy the Express API first. Set the Edge secret `EXPRESS_API_ORIGIN` to the trusted HTTPS origin of that API without a path. Set `FRONTEND_ORIGINS` and redeploy `admin` and `reports`. They forward the bearer token and request to the same Express handlers, preserving status codes. Categories and the optional signed Clerk webhook remain separate. Use the same administrator email on both sides. Retire any previously deployed wards function separately. Removing its source does not delete a remote function.

## Roles and workflow

A citizen can file a report. An administrator verifies the report, enables a citizen as a field worker and assigns the task. The worker starts cleanup, checks in near the pin and submits a geolocated photo. The officer can return the submission or approve the current proof version. Reopening resets the active assignment and measurement. Anonymous residents track reports by ticket. No ward selection is required.

The existing worker list automatically orders up to 100 tasks starting at the oldest assignment in the returned list. The direct API accepts a starting location. Distance estimates follow straight-line great-circle segments. They do not account for roads or traffic.

| Method and path under /api/v1 | Contract |
| --- | --- |
| POST /routes/optimize | Signed-in users supply optional start_location and 1–100 waypoints with latitude and longitude. Returns ordered waypoints, sequence, distance_to_next_km and total_distance_km. |
| POST /ai/classify-waste | Signed-in users can send JPEG, WebP or PNG bytes up to 5 MiB, or image_base64 within the 1 MiB JSON limit. A configured HTTPS model receives the bytes and returns an array of label and score objects. A top score below 0.5 yields a null category. Missing configuration returns 503. |
| POST /reports/field/workers | Admin sets email and enabled for an active citizen. |
| POST /reports/field/:id/assign | Admin supplies worker_id. The worker can use GET /reports/field/mine, then POST /reports/field/:id/start and /check-in. |
| PUT /reports/field/:id/weight | Assigned worker supplies numeric weight_collected_kg during cleanup before submitting proof. |
| POST /vehicles and PATCH /vehicles/:id | Admin can supply positive capacity_kg or null. Assign an active field worker or admin with PATCH /vehicles/:id/driver and driver_id. |
| POST /vehicles/:id/location | Assigned active field worker or admin supplies latitude and longitude, optional speed_kmh and heading. Fleet reads remain admin-only. No continuous phone tracking is enabled. |
| GET /analytics/performance | Includes approved field cleanups and historical records, plus recorded collected_kg. |
| PUT /notifications/push | Stores a browser PushSubscription for the signed-in user. |

The optional administrator page at `/admin/city` shows projected report clusters, up to 100 bins and the latest vehicle fixes. Navigate directly to keep existing menus unchanged. GPS requires an authorized device posting updates. Capacity, weight and server classification are API features. The existing photo suggestion button still uses on-device CLIP and never automatically uploads photos to an external model.

## Optional integrations

- **Realtime** — Supply `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time. Check the Supabase Realtime publication includes public.refresh_signal. Only a revision marker is published by this migration. The client refetches active queries through Express, with periodic reconciliation when visible. Keep service-role keys on the server.
- **Notifications** — In-app records are always saved. External delivery is disabled by default. Set `EMAIL_DELIVERY_ENABLED=true`, `EMAIL_FROM` and either `EMAIL_DELIVERY_PROVIDER=resend` with `RESEND_API_KEY`, or `EMAIL_DELIVERY_PROVIDER=smtp` with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS`. SMTP requires TLS.
- **Browser push** — Set `PUSH_DELIVERY_ENABLED=true`, `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Build the frontend with the matching `VITE_VAPID_PUBLIC_KEY`. Open the existing notification bell over HTTPS or localhost and allow notifications. Messages contain a generic prompt. The queue processes unread notifications for active accounts, retries up to five times and expires entries after one day. Delivery is at least once during retries, so duplicates are possible. Enabling a channel may deliver recent unread notifications.
- **Classification** — Set `WASTE_MODEL_URL` and optional `WASTE_MODEL_TOKEN` for a trusted model endpoint. Use the on-device option for photos that should remain local during analysis.
- **Scheduled jobs** — Run `npm run job:sla` periodically for overdue tasks and stale GPS alerts, and `npm run job:retention` daily for old telemetry. External delivery runs inside the API process.
