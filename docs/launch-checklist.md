# Launch / go-live checklist

Operator steps (secrets and DNS are never committed). Cross-check [ENV.md](../ENV.md).

## Secrets & mail

- [ ] Fill `.dev.vars.production` / `.env.production`: `SESSION_SECRET`, `BETTER_AUTH_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `ANALYTICS_IP_SALT`, `TURNSTILE_SECRET_KEY`, `CRON_SECRET`
- [ ] Wrangler vars: `ENABLE_ACCOUNTS=true`, `WEB_ORIGIN=https://encore.casa`, `TURNSTILE_SITE_KEY`, `EMAIL_FROM=Encore <hello@encore.casa>`
- [ ] `npm run secrets:check:prod` then `npm run secrets:sync:prod`
- [ ] Resend: verify `encore.casa` (DKIM / SPF / MX per ENV.md)
- [ ] Staging: same with `.dev.vars.staging` → `secrets:sync:staging`

## DNS & edge

- [ ] Apex `encore.casa` + `staging.encore.casa` point at Workers
- [ ] Staging behind Cloudflare Access ([staging-access.md](staging-access.md)); `workers_dev` off for staging
- [ ] `www` → apex redirect
- [ ] Cloudflare Rate Limiting / WAF on `/api/auth/*` and sensitive `/v1/auth/*`

## Database

- [ ] `npm run db:migrate:staging` then `db:migrate:prod` (never `db:seed` / `db:clear:all` / `db:reset` in prod)
- [ ] Promote admin/developer emails (`auth:promote:admin:prod`, etc.)

## Smoke (staging)

- [ ] Magic link / password sign-in
- [ ] Daily complete (Stitch / Quilt / Weave)
- [ ] Catalogue progress
- [ ] Leaderboard opt-in
- [ ] `/whats-new` loads

## Release

- [ ] `npm run check && npm run test:ci && npm run build`
- [ ] `npm run release:cut -- --minor` (or merge Version PR) → tag `v0.1.0`
- [ ] `release:board --approve` for first What’s New entry
- [ ] Deploy via tag workflow or `npm run deploy:prod`
- [ ] Confirm catalogues committed: `stitch-v2`, `quilt-v1`, `weave-v1`
- [ ] Competitive copy: times are soft-trusted

## Catalogues

| Game   | Artifact                                    | Notes                                                          |
| ------ | ------------------------------------------- | -------------------------------------------------------------- |
| Stitch | `apps/web/public/catalogues/stitch-v2.json` | ~1000                                                          |
| Quilt  | `…/quilt-v1.json`                           | ~1000                                                          |
| Weave  | `…/weave-v1.json`                           | Smaller curated set (~100); grow later or pin dailies via pool |
