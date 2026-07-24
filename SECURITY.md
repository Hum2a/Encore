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

## HTTP headers (cache + CSP)

Encore is a single Worker with Static Assets (not Cloudflare Pages).

| Surface                         | Owner                                                                 | What                                                                                                                                                                        |
| ------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SPA HTML, JS, brand, catalogues | [`apps/web/public/_headers`](apps/web/public/_headers)                | Cache-Control (shell `must-revalidate`, hashed `/assets/*` immutable, short TTL for catalogues/whats-new), enforced CSP, nosniff, Referrer-Policy, Permissions-Policy, COOP |
| `/v1/*`, `/api/auth/*`          | Hono [`securityHeaders`](apps/api/src/middleware/security-headers.ts) | `Cache-Control: no-store`, minimal API CSP, nosniff / Referrer / COOP; HSTS on HTTPS outside `ENVIRONMENT=development`                                                      |

CSP allowlists Turnstile (`challenges.cloudflare.com`), Google Fonts, Stripe Checkout/Portal `form-action`, and same-origin `connect-src` / `worker-src`. React inline styles require `style-src 'unsafe-inline'`.
