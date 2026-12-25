<div align="center">

# CleanCity — Public Waste Collection Monitoring System

**A modern, transparent civic platform for reporting street waste, monitoring smart IoT bins, and tracking verified municipal cleanups in real time.**

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://supabase.com/)

[Features](#key-features) • [Architecture](#system-architecture) • [Project Structure](#project-structure) • [Quick Start](#getting-started) • [API Overview](#api-overview)

</div>

---

## Overview

**CleanCity** bridges the gap between citizens and municipal sanitation operations. Residents can snap a photo, drop a GPS pin, and submit a waste complaint in under 20 seconds **without creating an account**, while municipal administrators triage incoming reports, monitor smart IoT bins, and publish verified cleanup evidence.

---

## Key Features

### Public Civic Portal (Zero Login Required)
- **Anonymous 3-Step Reporting (`/report`)**: Upload photographic evidence, pin exact coordinates on an interactive Leaflet map, select waste category, and receive a private tracking ticket ID.
- **Live Ticket Tracker (`/track`)**: Real-time complaint status lookup (`submitted` → `verified` → `assigned` → `in_progress` → `resolved` / `rejected`) with timeline history and map coordinates.
- **Public Live Feed (`/feed`)**: Transparent, filterable feed of neighborhood waste reports, cleanup progress, and verified resolutions.
- **Smart IoT Bins Radar (`/bins`)**: Live ultrasonic fill-level telemetry (`Normal < 80%`, `Critical ≥ 80%`, `Maintenance`) plotted on an interactive spatial map.
- **Waste Segregation Guide (`/categories`)**: Color-coded classification cards with accepted/excluded materials and SLA turnaround times.
- **Bilingual & Theme Support**: Instant switching between **English** and **Kannada (`ಕನ್ನಡ`)**, plus **Light** (Warm Alabaster) and **Dark** (Deep Obsidian) themes.

### Admin Operations Console
- **Operations Overview (`/admin`)**: Real-time KPI cards, 6-state lifecycle distribution chart, sanitation fleet status table, and one-click CSV compliance export.
- **Report Triage Desk (`/admin/triage`)**: High-speed review queue to verify valid citizen complaints or reject invalid/duplicate submissions with documented reasons.
- **Reports Explorer (`/admin/reports` & `/admin/reports/:id`)**: Searchable, paginated incident registry with quick-inspect modals and dedicated geotagged audit pages.

---

## System Architecture

```mermaid
graph LR
    subgraph Client["Frontend SPA (React + Vite :5173)"]
        Public["Public Portal\n(/, /report, /track, /feed, /bins)"]
        Admin["Admin Console\n(/admin, /admin/triage, /admin/reports)"]
    end

    subgraph API["Backend REST API (Express 5 :5000)"]
        Middleware["Auth, CORS, Helmet, Rate Limiter, Zod"]
        Routes["/api/v1/* Route Handlers & Controllers"]
        Jobs["Background Jobs (SLA & Retention)"]
    end

    subgraph Data["PostgreSQL / Supabase"]
        DB[("30 Schema Migrations\nReports, Bins, Vehicles, Profiles, Audits")]
    end

    Public -->|Vite Proxy /api/v1| Middleware
    Admin -->|Bearer Token| Middleware
    Middleware --> Routes
    Routes --> DB
    Jobs --> DB
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, TanStack React Query, React Router v6, Leaflet, Recharts, Lucide Icons, i18next |
| **Backend** | Node.js (ESM), Express 5, Zod, Pino Logger, Helmet, CORS, Prom-client (Prometheus `/metrics`) |
| **Database** | PostgreSQL (`pg` pool) / Supabase, 30 versioned SQL migrations, transactional state machine |
| **Auth** | Clerk (`@clerk/backend`, `@clerk/react`) and PostgreSQL roles |

---

## Project Structure

```text
Public-Waste-collection-Monitoring-System/
├── backend/                  # Express 5 REST API & background jobs
│   ├── bin/                  # CLI tools (migrate, seed, user management)
│   ├── certs/                # SSL certificates for PostgreSQL TLS
│   ├── scripts/              # Verification & demo scripts
│   ├── src/
│   │   ├── config/           # Environment & database pool setup
│   │   ├── controllers/      # Route business logic
│   │   ├── jobs/             # SLA escalation & retention cron jobs
│   │   ├── middlewares/      # Auth, rate limiting, request ID, validation
│   │   ├── routes/           # Express v5 API route definitions
│   │   ├── services/         # Notifications, storage, duplicate detection
│   │   ├── app.js            # Express app assembly & security middleware
│   │   └── server.js         # HTTP server entry point (port 5000)
│   ├── tests/                # Node native test runner suites
│   └── package.json
│
├── frontend/                 # React + TypeScript + Vite SPA
│   ├── public/               # Static assets & MSW worker
│   ├── src/
│   │   ├── features/
│   │   │   ├── admin/        # Overview, Triage, Reports Explorer, Report Detail
│   │   │   ├── auth/         # SignIn, SignUp, RouteGuard, AuthProvider
│   │   │   ├── landing/      # Public landing page
│   │   │   └── public/       # Report Wizard, Tracker, Feed, Smart Bins, Categories
│   │   ├── lib/              # Typed API client, placeholders, utils
│   │   ├── shared/           # Reusable UI primitives, layout shell, MapView
│   │   ├── styles/           # Tailwind & design system CSS tokens
│   │   └── routes.tsx        # Application route table
│   ├── vite.config.ts        # Vite config with /api proxy to :5000
│   └── package.json
│
└── database/                 # Canonical PostgreSQL SQL migrations & seeds
    ├── migrations/           # 001 through 030 SQL migrations
    └── seeds/                # dev_seed.sql
```

---

## Collection services

See [setup and API details](docs/collection-services.md) for field assignments, live updates, vehicle measurements, browser push, email, routing, on-device and server classification, and the optional administrator city view at `/admin/city`.

## Getting Started

### Prerequisites
- **Node.js** `24.x`
- **npm** `>= 10.x`
- A **PostgreSQL** or **Supabase** database instance

### 1. Clone the Repository
```bash
git clone https://github.com/Srujanhariwal18/Public-Waste-collection-Monitoring-System.git
cd Public-Waste-collection-Monitoring-System
```

### 2. Configure & Start the Backend
```bash
cd backend
npm install
cp .env.example .env
```
Update `backend/.env` with your `DATABASE_URL` and required environment variables (see [`backend/.env.example`](backend/.env.example)), then run migrations and start the API server:

```bash
# Apply database migrations
npm run migrate

# (Optional) Seed development data (requires ALLOW_DEV_SEED=true and DATABASE_DEV_TARGET_ID)
npm run seed

# Start backend in watch mode on http://localhost:5000
npm run dev
```

### 3. Configure & Start the Frontend
Open a second terminal from the repository root:
```bash
cd frontend
npm install

# Start Vite dev server on http://localhost:5173
npm run dev
```
Vite automatically proxies `/api/*` requests to `http://127.0.0.1:5000`.

### Clerk login

- Set `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, and `ADMIN_EMAIL` in `backend/.env`. The keys must come from the same Clerk instance. Set `FRONTEND_ORIGINS` to the exact origin where the frontend runs, such as `http://localhost:5173`. If you set `CLERK_AUTHORIZED_PARTIES`, include that same origin there.
- Set `VITE_CLERK_PUBLISHABLE_KEY` in `frontend/.env` to the same publishable key. For two separate local servers, set `VITE_API_URL=/api/v1`, `VITE_BACKEND_URL=http://127.0.0.1:5000`, and `VITE_USE_MOCK=false`.
- The administrator uses `/sign-in` with the verified primary email matching `ADMIN_EMAIL` and an active admin profile in PostgreSQL. Citizens use `/citizen/sign-in` or `/sign-up`. To link an existing citizen profile after they verify the same email in Clerk, run `npm --prefix backend run user:link-clerk -- citizen@example.com`.
- For a hosted backend, set `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `ADMIN_EMAIL`, and `FRONTEND_ORIGINS` in the Render service's environment. The default VITE_API_URL is `https://cleancity-backend-zfbz.onrender.com/api/v1`. Vite proxies development requests to this service. Production builds call it directly. Rebuild the frontend after changing the URL.

---

## Available Scripts

### Backend (`backend/`)
| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Express server with `--watch` on port `5000` |
| `npm start` | Start Express server in production mode |
| `npm test` | Run backend test suites using `node --test` |
| `npm run migrate` | Execute pending SQL migrations cleanly in transactions |
| `npm run seed` | Seed development data (protected by target DB safety checks) |
| `npm run job:sla` | Run SLA breach escalation check |
| `npm run job:retention` | Run telemetry retention cleanup job |

### Frontend (`frontend/`)
| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server on port `5173` |
| `npm run build` | Type-check (`tsc`) and build production bundle (`vite build`) |
| `npm run preview` | Preview production bundle locally |
| `npm test` | Run frontend unit tests |

---

## API Overview

All API endpoints are served under `/api/v1` (plus `/health`, `/ready`, and `/metrics`).

| Resource | Base Path | Highlights |
| :--- | :--- | :--- |
| **Public** | `/api/v1/public` | Anonymous report submission, live ticket tracking, public feed, citywide stats |
| **Reports** | `/api/v1/reports` | Paginated report queries, status updates, CSV export, report details |
| **Smart Bins** | `/api/v1/bins` | IoT bin telemetry & fill-level status |
| **Categories** | `/api/v1/categories` | Active waste categories |
| **Vehicles & Analytics** | `/api/v1/vehicles`, `/api/v1/analytics` | Fleet status and operational overview metrics |
| **Admin** | `/api/v1/admin` | User role/status management, audit logs, category administration |
| **Auth & Users** | `/api/v1/auth`, `/api/v1/users` | Sign-in, sign-up, current profile, session management |
| **Observability** | `/health`, `/ready`, `/metrics` | Service liveness, database readiness, Prometheus metrics |

---

<div align="center">
  Built for cleaner, more accountable cities.
</div>
