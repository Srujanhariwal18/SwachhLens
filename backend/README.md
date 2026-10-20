# ECO-WATCH Backend

Backend services for the **ECO-WATCH (Public Waste Collection Monitoring System)**, combining an Express.js 5 REST API with Supabase Edge Functions, PostgreSQL (`pg`), and Clerk authentication.

## Directory Structure

```text
backend/
├── bin/                 # CLI runners
│   ├── migrate.js       # Transactional advisory-locked migration runner
│   └── seed.js          # Development seed runner with safety checks
├── certs/               # SSL / TLS certificates (if applicable)
├── src/                 # Express.js REST API source
│   ├── app.js           # Express app setup, CORS, and middleware
│   ├── server.js        # Server entry point with graceful shutdown
│   ├── config/          # Database pool and environment config
│   ├── controllers/     # Route controllers
│   ├── middleware/      # Auth, authorization, rate limiters, validation
│   ├── routes/          # Express route definitions
│   └── services/        # Business logic & transaction managers
├── supabase/            # Supabase Edge Functions & configuration
│   ├── config.toml      # Supabase local/remote function configuration
│   └── functions/       # TypeScript Edge Functions
│       ├── _shared/     # Shared auth, DB client, CORS, and formatting utilities
│       ├── admin/
│       ├── assignments/
│       ├── categories/
│       ├── clerk-webhook/
│       ├── driver-assignment-details/
│       ├── driver-dashboard/
│       ├── reports/
│       ├── verification/
│       └── wards/
└── tests/               # Consolidated test suites (Express + Edge Functions)
```

## Available Scripts

From the repository root or inside `backend/`:

| Command | Description |
|---|---|
| `npm start` | Starts the production Express server |
| `npm run dev` | Starts Express in watch mode (`node --watch src/server.js`) |
| `npm test` | Runs the full test suite (318 tests) |
| `npm run test:edge` | Runs Edge Function test suites (61 tests) |
| `npm run migrate` | Executes pending SQL migrations safely |
| `npm run seed` | Seeds test data (requires development environment) |
