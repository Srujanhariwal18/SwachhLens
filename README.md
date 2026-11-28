# CleanCity local development

Copy `backend/.env.example` to `backend/.env` and configure `DATABASE_URL` for your PostgreSQL database. From the project root, install dependencies with `npm ci --prefix backend` and `npm ci --prefix frontend`. Apply pending migrations with `npm --prefix backend run migrate`.

Run the two servers in separate terminals:

1. `npm --prefix backend run dev`
2. `npm --prefix frontend run dev`

Open the Vite URL (normally http://localhost:5173). Vite forwards `/api/v1` to the backend at http://127.0.0.1:5000. If you change the backend `PORT`, set `VITE_BACKEND_URL` in `frontend/.env.local` to the matching backend origin and restart Vite. Keep `VITE_API_URL=/api/v1` to use the proxy.

Check http://localhost:5000/ready to confirm the backend can reach PostgreSQL.

Citizen reporting, the public feed, and report tracking do not require an account. To try a demo, open `/sign-in`, choose a demo account, and submit the prefilled credentials. The demo runs in the current browser tab without changing your environment settings or using the real backend. Sign out or choose **Exit demo** to return to the live site.

## Admin and citizen sign-in

1. Set `ADMIN_EMAIL` in `backend/.env` and in the Render backend's Environment settings to the email of your administrator. If the account needs to be created or assigned the admin role, run `npm --prefix backend run user:set -- admin@example.com admin` with the chosen email. This command connects to the database configured in `backend/.env`.
2. If the account needs a password, set `LOCAL_AUTH_PASSWORD` privately and run `node --env-file=.env bin/set-password.js admin@example.com` from the `backend` folder. Choose a password different from the demo credentials and remove the temporary environment variable after provisioning. The administrator signs in at `/sign-in`.
3. In Clerk, enable email sign-in and email verification. Set `CLERK_SECRET_KEY` and `CLERK_PUBLISHABLE_KEY` from the same instance in `backend/.env` or Render. Add each frontend origin to `FRONTEND_ORIGINS`. If you set `CLERK_AUTHORIZED_PARTIES`, include each exact frontend origin where Clerk sign-in is allowed. Restart the backend after changing these values.
4. Set `VITE_CLERK_PUBLISHABLE_KEY` in `frontend/.env.local` or the frontend hosting provider's build environment. Restart or rebuild the frontend. Citizens use `/citizen/sign-in` or `/sign-up`. Public reporting and tracking remain available.
5. For an existing citizen profile, have the citizen sign up in Clerk and verify the same primary email. Run `npm --prefix backend run user:link-clerk -- citizen@example.com` to link their Clerk account to the existing profile. This preserves their report history.

## Host the backend on Render

1. In the Render dashboard, choose **New → Blueprint** and connect this repository. The root `render.yaml` defines a Node web service on the free plan.
2. Enter your Supabase **Session pooler** connection string (port 5432) as the Render secret `DATABASE_URL`. Use the same migrated database as the local backend. For a different database, apply migrations against that database before deploying the API.
3. After deployment, open `https://<service>.onrender.com/ready`. A `200` means Express can reach PostgreSQL. Check `/api/v1/categories` as a public API smoke test.

To use the hosted API with a local frontend, set `VITE_API_URL=https://<service>.onrender.com/api/v1` and `VITE_USE_MOCK=false` in `frontend/.env.local`. Remove the local `VITE_BACKEND_URL` override or change it to the Render service origin, then restart Vite. If you deploy the frontend, add its full origin to the backend's `FRONTEND_ORIGINS` and, if set, `CLERK_AUTHORIZED_PARTIES` in Render. Set the hosted API URL in the frontend build settings.

For a manual Render **Web Service**, leave Root Directory blank and use the build command, start command, and health check path from `render.yaml`. Apply pending database migrations before deploying changes that require them. Render assigns the backend port automatically.
