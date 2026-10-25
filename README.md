<div align="center">

# 🌿 Public Waste Collection Monitoring System

### *A robust, transparent, and backend-driven platform for modern municipal waste operations.*

[![Node.js](https://img.shields.io/badge/Node.js-v20%2B%20%7C%20v22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Supabase Edge Functions](https://img.shields.io/badge/Supabase-Edge%20Functions%20(Deno)-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/docs/guides/functions)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white)](https://clerk.com/)
[![Tests](https://img.shields.io/badge/Tests-409%20Passing-brightgreen?logo=node.js&logoColor=white)](#testing--quality-assurance)
[![Vulnerabilities](https://img.shields.io/badge/Vulnerabilities-0-success?logo=snyk&logoColor=white)](#security--reliability-architecture)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

[Overview](#-overview) •
[Architecture](#-system-architecture) •
[Key Roles & Workflows](#-roles--operational-workflows) •
[API Highlights](#-api-specification--endpoints) •
[Security & Reliability](#-security--reliability-architecture) •
[Getting Started](#-getting-started) •
[Testing](#-testing--quality-assurance) •
[Documentation](#-comprehensive-documentation)

</div>

---

## 📖 Overview

The **Public Waste Collection Monitoring System** solves the transparency and coordination challenges of municipal waste collection. By unifying citizen reporting, driver dispatching, photographic proof of collection, and supervisor verification into a single verifiable audit chain, the platform ensures civic accountability, prevents unserviced bins, and eliminates "ghost collections."

### Core Architectural Pillars
- **Canonical Production Backend:** Resilient **Express 5 REST API (Node.js >= 22)** as canonical production gateway with background cron jobs, Prometheus observability, and comprehensive PostgreSQL transactional integrity, accompanied by hardened Supabase Edge Functions for legacy compatibility.
- **Identity & Authorization Decoupling:** Cryptographic authentication via **Clerk JWTs**, while PostgreSQL maintains absolute authority over user roles, account-active states, and spatial ward assignments.
- **Ward-Isolated Governance:** Supervisors are strictly partitioned to designated wards, backed by relational constraints and database-level audit triggers.
- **Strict Photographic Evidence & State Machines:** Unidirectional, transactional status transitions for reports and assignments with mandatory proof-of-work validation.
- **Zero-Dependency Native Tooling:** Full unit, integration, and Edge function test suites written natively for the Node.js test runner (`node:test`, `node:assert`).

---

## 🏛 System Architecture

The platform uses a hybrid architectural pattern designed for high availability, transactional integrity, and minimal latency.

```mermaid
flowchart TD
    subgraph Clients["Client Applications"]
        WEB["Civic Web App (React / Vite)"]
        MOB["Worker Mobile Client"]
    end

    subgraph Auth["Identity & Authentication"]
        CLERK["Clerk Identity Provider\n(JWT Bearer Tokens)"]
        WEBHOOK["Clerk Webhooks\n(Svix Verified)"]
    end

    subgraph Gateways["API Gateway Tier"]
        EDGE["Supabase Edge Functions\n(Deno / TypeScript)\nPrimary Production Gateway"]
        EXP["Express 5 REST API\n(Node.js >= 22)\nDevelopment & Fallback"]
    end

    subgraph Middleware["Cross-Cutting Security & Routing"]
        AUTH_VAL["JWT Validation & Claims Extraction"]
        RBAC["DB Role Resolution & Active Checks"]
        RATE["In-Memory Sliding-Window Rate Limiter"]
        WARD["Spatial Ward Boundary Guard"]
    end

    subgraph DataTier["Data Tier (Supabase PostgreSQL)"]
        DB[("PostgreSQL Database\n(Profiles, Wards, Reports, Assignments)")]
        MIG["Transactional Advisory-Locked Migrations"]
        AUDIT["Immutable Append-Only Audit Triggers"]
    end

    WEB -->|1. Authenticate| CLERK
    MOB -->|1. Authenticate| CLERK
    WEB -->|2. HTTP Request + Bearer JWT| EDGE
    MOB -->|2. HTTP Request + Bearer JWT| EDGE
    WEB -.->|Failover Requests| EXP
    MOB -.->|Failover Requests| EXP

    CLERK -->|user.created / updated / deleted| WEBHOOK
    WEBHOOK -->|POST /clerk-webhook| EDGE
    WEBHOOK -.->|POST /api/v1/webhooks/clerk| EXP

    EDGE --> RATE --> AUTH_VAL --> RBAC --> WARD
    EXP --> RATE --> AUTH_VAL --> RBAC --> WARD
    WARD --> DB
    MIG --> DB
    AUDIT --> DB
```

---

## 👥 Roles & Operational Workflows

The application enforces a fine-grained, 4-tier Role-Based Access Control (RBAC) model:

| Role | Primary Responsibilities | Authorization Boundary |
| :--- | :--- | :--- |
| **Citizen** | Submits waste reports with GPS coordinates, photos, and descriptions; tracks status of personal submissions; views public wards and waste categories. | Strict record ownership (`reporter_id == profile.id`). |
| **Driver** | Accesses real-time collection assignment dashboard; starts assignments (`in_progress`); submits collection proof (photos, weight, notes). | Strict assignment ownership (`driver_id == profile.id`). |
| **Supervisor** | Inspects pending collection records; approves or rejects completed driver tasks with mandatory justification notes. | **Spatial Ward Boundary**: Can only inspect and verify tasks in explicitly assigned wards (`supervisor_ward_assignments`). |
| **Admin** | Manages supervisor-to-ward allocations; manages municipal fleet and waste categories; accesses system-wide audit history and worker rosters. | Global municipal administrative authority. |

### Domain State Machines

#### 1. Waste Report Lifecycle
```mermaid
stateDiagram-v2
    direction LR
    [*] --> submitted: Citizen Submits
    submitted --> verified: Supervisor Validates
    submitted --> rejected: Invalid Report
    verified --> assigned: Dispatched to Driver
    assigned --> in_progress: Driver En Route
    in_progress --> resolved: Collection Verified & Approved
    resolved --> [*]
    rejected --> [*]
```

#### 2. Collection Assignment Lifecycle
```mermaid
stateDiagram-v2
    direction LR
    [*] --> assigned: Task Dispatched
    assigned --> in_progress: Driver Starts Route
    in_progress --> completed: Proof Uploaded
    completed --> verified: Supervisor Approves
    completed --> rejected: Supervisor Rejects
    rejected --> in_progress: Retry Collection
    verified --> [*]
```

---

## 🛠 Technology Stack

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| **Runtime** | [Node.js](https://nodejs.org/) (v20+ / v22+) & [Deno](https://deno.com/) | High-performance JavaScript/TypeScript runtimes. |
| **API Framework** | [Express 5](https://expressjs.com/) | Modern development and fallback REST API server. |
| **Serverless Gateway** | [Supabase Edge Functions](https://supabase.com/docs/guides/functions) | Low-latency TypeScript micro-endpoints deployed on Deno at the edge. |
| **Database** | [PostgreSQL 15](https://www.postgresql.org/) (Supabase) | Relational data persistence with strict foreign keys, check constraints, and triggers. |
| **Authentication** | [Clerk](https://clerk.com/) (`@clerk/backend`) | Cryptographic JWT session validation and user identity management. |
| **Webhook Security** | [StandardWebhooks](https://github.com/standard-webhooks/standard-webhooks) / Svix | Asymmetric cryptographic verification of incoming user lifecycle events. |
| **Security Headers** | [Helmet](https://helmetjs.github.io/) | Automated secure HTTP header configuration (HSTS, CSP, XSS filtering). |
| **Database Driver** | [pg](https://node-postgres.com/) | Node-postgres connection pooling with mandatory TLS/SSL certificate enforcement. |
| **Test Runner** | Native `node:test` & `node:assert` | Zero-dependency, ultra-fast test execution. |

---

## 📡 API Specification & Endpoints

All endpoints adhere to a predictable, standardized JSON envelope:

```json
// Success Response (HTTP 200, 201)
{
  "status": "success",
  "data": { ... }
}

// Error Response (HTTP 4xx, 5xx)
{
  "status": "error",
  "message": "Human-readable sanitized error description"
}
```

### Core API Routes Reference

| Method | Endpoint | Access Boundary | Description |
| :---: | :--- | :--- | :--- |
| **GET** | `/api/v1/wards` | Public | List all municipal wards with zone details. |
| **GET** | `/api/v1/wards/:id` | Public | Retrieve single ward details. |
| **GET** | `/api/v1/categories` | Public | List active waste categories with default priorities. |
| **POST** | `/api/v1/reports` | Citizen / Staff | Submit new waste issue with coordinates and photo. |
| **GET** | `/api/v1/reports` | Citizen / Staff | List paginated waste reports with filter support. |
| **GET** | `/api/v1/reports/:id` | Citizen / Staff | Retrieve single waste report details. |
| **PATCH**| `/api/v1/reports/:id/status`| Supervisor / Admin | Transition report status following strict state machine. |
| **GET** | `/api/v1/driver/dashboard` | Driver Only | Driver collection assignments feed and summary stats. |
| **GET** | `/api/v1/driver/assignments/:id`| Driver Only | Detailed assignment view with ownership validation. |
| **GET** | `/api/v1/verification/pending` | Supervisor / Admin | Pending verifications queue (ward-scoped for supervisors). |
| **PATCH**| `/api/v1/verification/:id/approve` | Supervisor / Admin | Approve completed collection; transitions report to resolved. |
| **PATCH**| `/api/v1/verification/:id/reject` | Supervisor / Admin | Reject collection record with mandatory audit reasoning. |
| **GET** | `/api/v1/admin/workers` | Admin Only | View all drivers and supervisors for dispatching. |
| **POST** | `/api/v1/admin/supervisors/:id/wards` | Admin Only | Atomically assign supervisor to ward with audit history. |
| **DELETE**| `/api/v1/admin/supervisors/:id/wards/:wardId` | Admin Only | Atomically unassign supervisor from ward with audit history. |
| **POST** | `/api/v1/webhooks/clerk` | Svix Signature | Synchronize Clerk user creation, update, and soft-deletion. |

*For complete query parameter options and request payloads, view the [API Contract Documentation](./docs/API_CONTRACT.md).*

---

## 🔒 Security & Reliability Architecture

- **Authoritative Database RBAC:** User roles and account status are strictly resolved against the PostgreSQL `profiles` table. Client-supplied role claims or headers are rejected.
- **In-Memory Sliding-Window Rate Limiting:** Protects endpoints against brute-force attacks and resource exhaustion (300 req/min general, 30 req/min for report submissions, 120 req/min for webhooks).
- **Log Sanitization & Secret Redaction:** Automated redactor strips connection strings (`postgres://[REDACTED]:[REDACTED]@...`), Svix secrets (`whsec_[REDACTED]`), and Clerk secret keys (`sk_live_[REDACTED]`) before console output.
- **Advisory-Locked Checksummed Migrations:** The migration runner (`bin/migrate.js`) acquires a PostgreSQL session-level advisory lock (`ADVISORY_LOCK_ID`) and validates SHA-256 file checksums before executing DDL inside atomic transactions.
- **Tamper-Proof Audit History:** `supervisor_ward_assignment_history` uses PostgreSQL append-only triggers (`prevent_ward_history_tampering()`) to guarantee an unalterable operational record.
- **Cache Invalidation & Privacy Guards:** Sensitive authenticated responses enforce `Cache-Control: no-store, private`, while static reference data (`/wards`, `/categories`) utilizes caching headers.
- **Graceful Process Shutdown:** Handles POSIX `SIGTERM`/`SIGINT` signals with configurable draining timeouts (`SHUTDOWN_TIMEOUT_MS`) to complete inflight requests before closing connection pools.

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: `v20.0.0` or higher (tested on Node.js 22 & 24)
- **PostgreSQL**: Hosted Supabase instance or local PostgreSQL 15+ container
- **Clerk Account**: For identity provider keys

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/Srujanhariwal18/Public-Waste-collection-Monitoring-System.git
cd Public-Waste-collection-Monitoring-System

# Install dependencies
npm install
```

### 3. Environment Setup
Copy the environment template and populate your local credentials:
```bash
cp .env.example .env
```

Key variables to configure:
```ini
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://postgres.YOUR_PROJECT_REF:PASSWORD@aws-0-region.pooler.supabase.com:5432/postgres?sslmode=require
CLERK_SECRET_KEY=sk_test_...
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_WEBHOOK_SECRET=whsec_...
FRONTEND_ORIGINS=http://localhost:3000,http://localhost:5173
```

### 4. Run Migrations
Apply versioned SQL migrations using the advisory-locked runner:
```bash
npm run migrate
```

*(Optional)* Seed development test fixtures (development environment only):
```bash
npm run seed
```

### 5. Start the Server
```bash
# Development mode with native file-watching
npm run dev

# Start frontend application (React 18 + Three.js + Vite)
npm run frontend

# Production start
npm start
```

---

## 🧪 Testing & Quality Assurance

The test suite runs with native Node.js tooling—no external testing framework dependencies required.

```bash
# Run all unit and integration tests (340 tests)
npm test

# Run Supabase Edge Function test suite (69 tests)
npm run test:edge

# Run security hardening and rate limiter tests
node --test tests/securityHardening.test.js

# Audit dependencies for known vulnerabilities
npm audit
```

### Test Coverage Highlights
- **409 Total Automated Tests** across 76 suites with 100% pass rate.
- **Authentication & Authorization:** Token expiry, malformed JWTs, role spoofing attempts, inactive profile rejection.
- **Isolation Boundaries:** Supervisor cross-ward access prevention, driver assignment ownership enforcement.
- **Edge Functions:** Full request/response simulations matching Supabase Edge runtime behavior.
- **Database & Concurrency:** Deadlock rollbacks, optimistic concurrency verification, checksum mismatch abortion.

---

## 📁 Repository Structure

```text
.
├── certs/                      # Root TLS/SSL certificates for PostgreSQL connections
├── database/                   # Database schema definitions and SQL documentation
│   ├── migrations/             # SQL schema migrations (001 through 011)
│   └── seeds/                  # Development fixture seeds
├── docs/                       # Comprehensive technical documentation
│   ├── API_CONTRACT.md         # Full REST API specification and request/response envelopes
│   ├── ARCHITECTURE.md         # System topology, sequence flows, and ER diagrams
│   ├── DEPLOYMENT.md           # Production deployment guide (Render & Supabase Edge)
│   ├── MEMORY.md               # Developer invariants, RBAC rules, and architectural memory
│   └── README.md               # Detailed backend documentation and specifications
├── migrations/                 # Primary version-controlled SQL migrations
├── seeds/                      # SQL seed scripts
├── src/                        # Express 5 REST API source code
│   ├── config/                 # PostgreSQL pool configuration & TLS enforcement
│   ├── controllers/            # Route controllers (admin, reports, driver, verification)
│   ├── middlewares/            # Auth, rate limiting, and request error sanitization
│   ├── routes/                 # Express route declarations
│   ├── services/               # Ward spatial authorization and domain services
│   ├── app.js                  # Express application setup
│   ├── server.js               # Application HTTP server entry point
│   └── shutdown.js             # Graceful process termination handler
├── supabase/                   # Supabase Edge Functions & configuration
│   ├── config.toml             # Supabase project configuration
│   └── functions/              # Edge microservices (reports, admin, driver, clerk-webhook)
│       └── _shared/            # Shared auth, db, cors, and wardAuth utilities
├── tests/                      # Automated test suite (native node:test)
├── .env.example                # Reference environment variable template
├── package.json                # Project dependencies and operational scripts
└── README.md                   # Project overview and GitHub landing page
```

---

## 📚 Comprehensive Documentation

For deep technical dives, refer to our dedicated documentation guides:

- 📐 [**System Architecture & Technical Design Document**](./docs/ARCHITECTURE.md)
- 📋 [**API Contract & Frontend Integration Specification**](./docs/API_CONTRACT.md)
- 🚀 [**Production Deployment & Hosting Guide**](./docs/DEPLOYMENT.md)
- 🧠 [**Project Memory & Architectural Guidelines**](./docs/MEMORY.md)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE) — free to use and adapt for academic, municipal, and commercial civic infrastructure initiatives.
