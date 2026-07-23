# 7. Better Auth as identity; Encore sessions remain play identity

Date: 2026-07-14

## Status

Accepted

## Context

Encore needs optional accounts (password, magic link, email verification, password reset) while keeping frictionless guest play. A custom magic-link stack duplicated what Better Auth already provides and lacked password + verification gates.

Play progress uses anonymous signed cookies (`encore_session`) and the `sessions` table with RLS. Colliding that with Better Auth’s own `session` model would blur guest vs account identity.

## Decision

- **Better Auth** is the account identity system: mounted at `/api/auth/*` on the Hono Worker, Drizzle tables `users` / `auth_session` / `auth_account` / `auth_verification`, Resend for magic / verify / reset mail from `@encore.casa`.
- **Encore play sessions** remain the guest/play identity: `POST /v1/session`, cookie `encore_session`, table `sessions` (unchanged name).
- After a Better Auth session exists, `POST /v1/auth/claim` migrates guest plays/streaks onto `users.id` once per anon session.
- `/v1/*` middleware resolves `userId` from Better Auth `getSession` (legacy `encore_user` cookie may still be cleared on sign-out).
- No OAuth in this phase. Accounts remain behind `ENABLE_ACCOUNTS`.

## Consequences

- One maintained auth protocol (BA client + server) instead of custom token tables for magic links.
- Schema and RLS must cover BA tables; play-session RLS model stays.
- Local Vite must proxy `/api/auth` (and `/v1`); production Worker must `run_worker_first` for `/api/auth/*`.
- Worker requires `compatibility_flags = ["nodejs_compat"]` (Better Auth uses Node crypto/async_hooks).
- Custom `auth_tokens` flow is retired.
