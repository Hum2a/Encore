# 8. Application roles: user, admin, developer

Date: 2026-07-14

## Status

Accepted

## Context

Encore needs privileged operators for a future admin panel (site controls, in-depth data) without conflating that with anon play sessions or letting clients self-elevate.

## Decision

- Store a single `users.role` text column constrained to `user` | `admin` | `developer` (default `user`).
- **Admin panel access:** `admin` and `developer` only (`canAccessAdminPanel` / `requireStaff` on `/v1/admin/*`).
- **Hardening:** Better Auth `additionalFields.role.input = false` + create hook forces `user`; Postgres trigger blocks role INSERT/UPDATE unless `app.allow_role_change=on`.
- **Elevation:** env allowlists `DEVELOPER_EMAILS` / `ADMIN_EMAILS` (upgrade-only on session resolve), ops scripts `auth:promote:admin|developer[:staging|:prod]` / `auth:grant-role`, and **staff-only** `/v1/admin/*` role mutations (audit-logged). No public self-serve role API.
- Role helpers live in `@encore/shared` so web and API share the same gate.

## Consequences

- Admin panel UI can mount later behind the existing staff middleware.
- First developer/admin must be listed in env or granted via ops script after sign-up.
- RLS tenant policies stay session/user scoped; role is authorization, not tenancy.
