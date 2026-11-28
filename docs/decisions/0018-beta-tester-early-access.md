# 18. Beta tester early access

Date: 2026-07-24

## Status

Accepted

## Context

Encore needs a way to let a small cohort try unfinished product surfaces before public launch, without expanding staff RBAC (`user` | `admin` | `developer`) or giving every operator automatic preview access.

## Decision

- **Membership is not a role.** Store `users.is_beta_tester boolean` (default false). Staff roles never imply beta access.
- **Named flags are cohort-wide.** A code registry in `@encore/shared` (`BETA_FLAGS`) lists experiments with status `beta` | `public` | `retired`. Every beta tester receives the same active flag ids via `/v1/auth/me` as `betaFlags`.
- **Explicit grant only:** admin `PATCH /v1/admin/users/:id/beta` (audit `user.beta.set`), ops scripts `auth:grant-beta` / `auth:revoke-beta` (and env-scoped variants), and upgrade-only `BETA_TESTER_EMAILS` bootstrap on session resolve.
- **DB guard:** trigger requires `app.allow_beta_change=on` so self-`UPDATE` under RLS cannot self-elevate (same posture as `users.role`).
- **Product gates:** catalog entries may use `status: 'beta'` + `betaFlag`; helpers `hasBetaFlag` / `isCatalogEntryUnlocked` / `isCatalogGameAccessible` keep home and deep links consistent.
- **Active flags:** `catalog.lattice` (Lattice 6x6 digit grid) and `catalog.polar` / `catalog.crest` / `catalog.rung` / `catalog.needle` (closed-beta grid logic). `catalog.glyph`, `catalog.summit`, and `catalog.meld` are `public`. Grant via `auth:grant-beta`, admin beta toggle, or `BETA_TESTER_EMAILS`. Catalogues: `npm run lattice:catalogue`, `npm run glyph:catalogue`, `npm run polar:catalogue`, and the crest, rung, needle, and meld twins.

## Consequences

- Adding an experiment = registry entry + call-site gates; shipping = set status `public` (or remove gates) and stop relying on membership.
- Admin UI can filter/toggle testers without role churn.
- Server routes that later expose beta-only data should call the same membership/flag helpers; client hide alone is not enough for sensitive APIs.
