# 5. RLS scoping

Date: 2026-07-07

## Status

Accepted (implemented Phase 4)

## Context

Player data (sessions, plays, streaks) must not leak across tenants. Anonymous sessions and optional accounts share the same scoping model.

## Decision

- Row Level Security **forced** on every table via `db:force-rls`.
- API sets per-request identity: `SET LOCAL app.current_session` / `app.current_user`.
- Policies scope rows to the caller's session or user ID.
- `puzzle_pool` and `daily_index` are read-only reference data.
- `db:rls:check` and `test:rls` prove cross-tenant access is blocked in CI.

## Consequences

- Defense in depth beyond application-layer authZ.
- Every schema migration must include RLS policies.
- Disposable DB branches in CI exercise real policy enforcement.
