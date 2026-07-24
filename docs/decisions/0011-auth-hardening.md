# 11. Auth hardening (sessions, abuse, account lifecycle)

Date: 2026-07-23

## Status

Accepted

## Context

Encore accounts (Better Auth + anon play sessions) needed production hardening: anti-enumeration, abuse controls, short-lived sessions, account settings / DSAR, and optional Google + MFA — without blocking guest play.

## Decision

- **Canonical host:** apex `encore.casa`; `www` → apex. Staging mirrors apex pattern; staging Worker crons disabled.
- **Secrets:** fail closed outside development without `SESSION_SECRET` (and auth secret when accounts on).
- **Abuse:** Turnstile on auth forms; 10 failures / 10 minutes lockout; password min 8 / max 128 + HIBP; generic public errors.
- **Sessions:** Better Auth `expiresIn` 24h + `updateAge` 5m; web keepalive via `/v1/auth/me` (forwards BA `Set-Cookie` on refresh); sign-out rotates `encore_session`.
- **Claim-once:** if play session already linked to another user → 409.
- **Account lifecycle:** soft-delete + grace hard-purge (unlink plays/streaks); staff GDPR export/purge; `email_events` retention 90 days.
- **Providers:** password + magic link kept; Google OAuth optional; optional TOTP + passkeys.

## Consequences

- Deploy checklist includes Turnstile/Google/admin email vars + `npm run smoke:auth:email` for Resend.
- Migrations `0005_auth_hardening` / `0006_passkeys` + RLS must ship with schema changes.
