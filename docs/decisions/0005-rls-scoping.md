# 5. RLS scoping

Date: 2026-07-07

## Status

Accepted (hardened 2026-07-14)

## Context

Player data (sessions, plays, streaks) must not leak across tenants. Anonymous sessions and optional accounts share the same scoping model. Better Auth later added identity tables (`users`, `auth_*`) that hold secrets and must not be readable from the play-session role.

## Decision

- Row Level Security **forced** on every public table via `packages/db/sql/rls/policies.sql` (applied on every `db:migrate` / `db:force-rls`).
- **Dual connection path:**
  - Play APIs: `withRls` → `SET LOCAL ROLE encore_app` + `app.current_session` / `app.current_user`.
  - Identity: table **owner** pool (Better Auth, role ops). `encore_app` has **no GRANT** on `auth_*` and restrictive deny policies.
- Play/tenant policies scope reads by session or linked user; writes require `session_id = app.current_session`.
- `users` under `encore_app`: self SELECT/UPDATE only; owner uses `users_service`. Role changes also require trigger GUC `app.allow_role_change`.
- `puzzle_pool` / `daily_index`: session-gated SELECT; no writes for `encore_app`.
- `db:rls:check` / `test:rls` prove FORCE catalog, cross-tenant deny, and auth deny on PGlite (and Neon when `DATABASE_URL` is set).

## Consequences

- Defense in depth beyond application-layer authZ.
- Every new table needs ENABLE + FORCE RLS + policies in the same PR as the migration.
- Play path must never query `auth_*`; identity path must not use `encore_app` for secrets.
