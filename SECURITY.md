# Security Policy

<p align="center">
  <a href="README.md">Encore</a>
  &nbsp;·&nbsp;
  <a href="docs/index.md">Docs</a>
  &nbsp;·&nbsp;
  <a href="ENV.md">ENV.md</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

## Supported versions

Security fixes target the latest release on `main` (currently the public `0.x` line).

## Reporting a vulnerability

> [!IMPORTANT]
> Email **security@encore.casa** with a description, impact, and steps to reproduce. Do not open a public GitHub issue for unfixed vulnerabilities.

We aim to acknowledge reports within a few business days.

## Policy

| Rule                        | Detail                                                              |
| --------------------------- | ------------------------------------------------------------------- |
| Secrets stay out of git     | Never commit `.env*`, `.dev.vars*`, API keys, or signing keys       |
| The client bundle is public | Do not put secrets in `VITE_*`                                      |
| Disclosure                  | Prefer coordinated disclosure; we will credit reporters who want it |

## Auth and abuse

Production should enable Cloudflare Turnstile, Resend-verified mail, and edge rate limits on `/api/auth/*` and sensitive `/v1/auth/*` (see [ENV.md](ENV.md)).

## HTTP headers (cache + CSP)

Encore is a single Worker with Static Assets (not Cloudflare Pages).

| Surface                         | Owner                                                                 | What                                                                                                                                                                        |
| ------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SPA HTML, JS, brand, catalogues | [`apps/web/public/_headers`](apps/web/public/_headers)                | Cache-Control (shell `must-revalidate`, hashed `/assets/*` immutable, short TTL for catalogues/whats-new), enforced CSP, nosniff, Referrer-Policy, Permissions-Policy, COOP |
| `/v1/*`, `/api/auth/*`          | Hono [`securityHeaders`](apps/api/src/middleware/security-headers.ts) | `Cache-Control: no-store`, minimal API CSP, nosniff / Referrer / COOP; HSTS on HTTPS outside `ENVIRONMENT=development`                                                      |

CSP allowlists Turnstile (`challenges.cloudflare.com`), Google Fonts, Stripe Checkout/Portal `form-action`, and same-origin `connect-src` / `worker-src`. React inline styles require `style-src 'unsafe-inline'`.

## Static `/assets/*` (hashed Vite chunks)

> [!WARNING]
> `not_found_handling = single-page-application` must **never** apply to missing `/assets/*` URLs. A 200 HTML body under `/assets/*.js` inherits `Cache-Control: immutable` from `_headers` and poisons the CDN for a year (dynamic import failures / white screens after deploy).

Mitigations:

- Worker `run_worker_first` includes `/assets/*`; [`serveStaticAsset`](apps/api/src/lib/serve-static-asset.ts) returns **404 + `no-store`** when the binding is missing, non-OK, or returns `text/html`.
- Service worker (`encore-shell-v4`) rejects HTML responses for asset/module requests.
- Client one-shot `location.reload()` on "Failed to fetch dynamically imported module".

**After deploy**, if a poisoned URL was already cached, purge it by URL in Cloudflare (Caching → Configuration → Custom Purge), e.g.:

- `https://encore.casa/assets/weave-board-ACPyWIYR.js`

Origin 404 alone does not clear an existing edge `CF-Cache-Status: HIT`. Confirm with `curl -sI <url>`: expect `404` and `Cache-Control: no-store`, not `text/html` + `immutable`.
