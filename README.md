# CleanCity local development

Copy `backend/.env.example` to `backend/.env` and configure `DATABASE_URL` for your PostgreSQL database. From the project root, install dependencies with `npm ci --prefix backend` and `npm ci --prefix frontend`. Apply pending migrations with `npm --prefix backend run migrate`.

Run the two servers in separate terminals:

1. `npm --prefix backend run dev`
2. `npm --prefix frontend run dev`

Open the Vite URL (normally http://localhost:5173). Vite forwards `/api/v1` to the backend at http://127.0.0.1:5000. If you change the backend `PORT`, set `VITE_BACKEND_URL` in `frontend/.env.local` to the matching backend origin and restart Vite. Keep `VITE_API_URL=/api/v1` to use the proxy.

Check http://localhost:5000/ready to confirm the backend can reach PostgreSQL. Accounts created before local authentication need a password set by an administrator using `backend/bin/set-password.js`.

Citizen reporting, the public feed, and report tracking do not require an account. To try either demo sign-in, set `VITE_USE_MOCK=true` in `frontend/.env.local`, restart Vite, and choose a demo account on the sign-in page. These credentials use browser mock data and provide no access to the real backend.
