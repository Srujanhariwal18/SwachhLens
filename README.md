# Public Waste Collection Monitoring System

**A backend-driven platform for transparent, accountable, and efficient public waste collection management.**

The system digitizes waste reporting, coordinates collection operations, manages driver assignments, and supports supervisor verification through role-based access control and a centralized database.

Built with **Node.js, Express 5, Supabase Edge Functions (Deno), PostgreSQL, and Clerk authentication**.

---

## Documentation Quick Links

Comprehensive project documentation is available in the [`docs/`](./docs/) directory:

- [**System Architecture & Technical Design**](./docs/ARCHITECTURE.md): High-level topology, components, state machines, sequence diagrams, and ER model.
- [**API Contract & Specification**](./docs/API_CONTRACT.md): Authoritative REST endpoint references, request/response envelopes, and authentication headers.
- [**Deployment & Operations Guide**](./docs/DEPLOYMENT.md): Render and Supabase Edge Function deployment procedures, environment variables, and health checks.
- [**Project Memory & Guidelines**](./docs/MEMORY.md): Key architecture decisions, RBAC rules, directory layout, and development invariants.
- [**Full Backend Documentation**](./docs/README.md): Detailed feature documentation, setup instructions, and database workflows.

---

## Quick Start

### 1. Prerequisites
- Node.js (v20+ or v22+)
- Access to Supabase PostgreSQL database
- Clerk authentication instance credentials

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Configuration
Copy the template and configure your local settings:
```bash
cp .env.example .env
```

### 4. Database Migrations
```bash
npm run migrate
```

### 5. Start Development Server
```bash
npm run dev
```

### 6. Run Automated Tests
```bash
# Run all backend unit & integration tests
npm test

# Run Supabase Edge Function tests
npm run test:edge
```
