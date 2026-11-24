# Database

This directory is the source of truth for PostgreSQL schema migrations and development seed data.

From the repository root, apply migrations with `npm --prefix backend run migrate`. From `backend/`, run `npm run migrate`. The runner loads `database/migrations/`, verifies applied checksums, and applies pending migrations in separate transactions under an advisory lock. Preserve applied files and add a numbered migration for schema changes.

Use `npm --prefix backend run seed` from the root to load `database/seeds/dev_seed.sql` on a development database. The seeder requires `NODE_ENV=development`, `ALLOW_DEV_SEED=true`, and a matching `DATABASE_DEV_TARGET_ID`.
