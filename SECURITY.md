# Security Policy

## Supported versions

Security fixes target the latest release on `main` (currently the public `0.x` line).

## Reporting a vulnerability

Email **security@encore.casa** with a description, impact, and steps to reproduce. Do not open a public GitHub issue for unfixed vulnerabilities.

We aim to acknowledge reports within a few business days.

## Policy

- Never commit secrets (`.env*`, `.dev.vars*`, API keys, signing keys).
- Do not put secrets in the client bundle (`VITE_*` is public).
- Prefer coordinated disclosure; we will credit reporters who want it.

## Auth & abuse

Production should enable Cloudflare Turnstile, Resend-verified mail, and edge rate limits on `/api/auth/*` and sensitive `/v1/auth/*` (see [ENV.md](ENV.md)).
