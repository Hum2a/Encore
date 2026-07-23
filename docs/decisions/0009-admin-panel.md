# 9. Admin panel privileged reads

Date: 2026-07-14

## Status

Accepted

## Context

Staff need cross-tenant visibility (users, plays, analytics) but play APIs correctly use `encore_app` + tenant RLS. Opening those policies for staff would weaken player isolation.

## Decision

- Admin UI at same-origin `/admin/*`; APIs under `/v1/admin/*` gated by `requireStaff`.
- Staff data access uses `withAdminDb` (owner/service pool) — not `encore_app`.
- Never expose `auth_account.password` or raw verification/session tokens in admin responses.
- Every admin mutation writes `admin_audit`.
- Capability matrix: admins and developers share ops; only developers grant `developer`, wipe pool, run email smoke / RLS probe.

## Consequences

- New admin tables (`admin_audit`, `email_events`) are FORCE RLS + revoked from `encore_app`.
- Play path remains unchanged.
- Docs/ERD must list admin tables when schema grows.
