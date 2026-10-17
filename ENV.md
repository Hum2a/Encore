# Environment variables

Encore uses **separate files per environment** (local / staging / production). Real values are never committed.

## File map

| Env        | Node tooling (DB, scripts)                   | Worker secrets (source of truth)                       |
| ---------- | -------------------------------------------- | ------------------------------------------------------ |
| Local      | [`.env`](.env.example)                       | [`.dev.vars`](.dev.vars.example)                       |
| Staging    | [`.env.staging`](.env.staging.example)       | [`.dev.vars.staging`](.dev.vars.staging.example)       |
| Production | [`.env.production`](.env.production.example) | [`.dev.vars.production`](.dev.vars.production.example) |

Committed templates: `.env.example`, `.env.staging.example`, `.env.production.example`, `.dev.vars.example`, `.dev.vars.staging.example`, `.dev.vars.production.example`.

`setup:dev-vars:merge` also **mirrors** root `.dev.vars*` → `apps/api/.dev.vars*` so Wrangler can read them next to `wrangler.toml`.

```bash
npm run setup:env:merge          # append missing keys from *.example → .env* (incl. commented templates)
npm run setup:dev-vars:merge     # same for .dev.vars* (+ mirror to apps/api/)
npm run setup:env:seed           # copy local secrets into staging/production files
npm run keys:generate            # fill missing rotatable secrets (session / cron / analytics salt)
npm run keys:rotate              # regenerate secrets in .env* / .dev.vars* (see below)
npm run keys:rotate:internal     # rotate CRON_SECRET + ANALYTICS_IP_SALT only
npm run keys:rotate:staging -- --sync   # rotate staging files + push to Worker
```

Prefer **distinct** secrets for production (edit `.env.production` / `.dev.vars.production` after seeding).

`db:migrate:staging` / `db:migrate:prod` load `.env.staging` / `.env.production` via `ENCORE_ENV`.
`secrets:sync:staging` reads `.dev.vars.staging` (same for production).

### Refresh staging DB from production

After launch, clone real prod data into staging for deploy smoke tests (destructive to **staging only**):

```bash
npm run db:copy:prod-to-staging -- preview   # hosts + approx row counts
npm run db:copy:prod-to-staging -- yes       # pg_dump prod → pg_restore staging + re-apply RLS
```

Needs `DATABASE_URL` in `.env.production` and `.env.staging`, plus local `pg_dump` / `pg_restore`. Never points at production as the restore target.

## Topology (deployed)

One Cloudflare Worker per environment serves the Vite SPA (Static Assets) and the Hono API:

| Env     | Hostname                      | Worker name      |
| ------- | ----------------------------- | ---------------- |
| Staging | `https://staging.encore.casa` | `encore-staging` |

Protect staging from the public with **Cloudflare Access** (email OTP / Cloudflare login - no VPN). See [docs/staging-access.md](docs/staging-access.md). Staging `workers_dev` is off so the `*.workers.dev` URL is not a public bypass.
| Production | `https://encore.casa` | `encore-production` |

API is same-origin: `https://encore.casa/v1/...` (no separate API Worker or Pages project).

```bash
npm run deploy:staging
npm run deploy:prod
```

Secrets — sync the matching root `.dev.vars.<env>` file (allowlisted keys only, via `wrangler secret bulk`):

```bash
npm run secrets:check:staging      # present / missing / empty (no upload)
npm run secrets:preview:staging    # show what would upload
npm run secrets:sync:staging       # .dev.vars.staging → encore-staging
npm run secrets:sync:prod          # .dev.vars.production → encore-production
npm run secrets:sync:all           # both
npm run secrets:list:staging       # names already on the Worker
```

Also: `npm run secrets:sync -- staging --preview`. Before upload, root `.dev.vars*` is mirrored to `apps/api/` (skip with `--no-mirror`).

Uploads non-empty allowlisted keys only: `SESSION_SECRET`, `BETTER_AUTH_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `CRON_SECRET`, `TURNSTILE_SECRET_KEY`, `GOOGLE_CLIENT_SECRET`, `ANALYTICS_IP_SALT`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Plain wrangler `[vars]` (`ENABLE_ACCOUNTS`, `ENABLE_BILLING`, `EMAIL_FROM`, `WEB_ORIGIN`, `TURNSTILE_SITE_KEY`, `STRIPE_PRICE_PREMIUM_MONTHLY`, `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS`, …) stay in `wrangler.toml` / dashboard vars.

### Rotating Encore-owned secrets (not third-party)

`keys:rotate` / `keys:generate` only touch **locally minted** secrets:

- `SESSION_SECRET` (signing)
- `CRON_SECRET`, `ANALYTICS_IP_SALT` (internal)

They **never** change third-party credentials (`BETTER_AUTH_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `TURNSTILE_*`, `GOOGLE_*`) — set those in `.dev.vars*` by hand (Better Auth falls back to `SESSION_SECRET` if unset), then `secrets:sync`.

```bash
npm run keys:rotate:internal                 # CRON_SECRET + ANALYTICS_IP_SALT (local+staging; skips prod)
npm run keys:rotate:signing                  # SESSION_SECRET only (invalidates sessions)
npm run keys:rotate:staging                  # rotate Encore-owned keys for staging files
npm run keys:rotate:staging -- sync          # …then secrets:sync **only those keys** to the Worker
npm run keys:rotate:prod -- sync             # production (--yes baked in); invalidates sessions
node scripts/keys-rotate.mjs internal local preview
```

(Windows npm often strips `--flags`; prefer the named scripts or positional args: `internal` / `signing` / `staging` / `sync` / `preview` / `yes`.)

Each environment gets its **own** new values (staging ≠ production). Within an env, `.env.<env>` and `.dev.vars.<env>` stay aligned.

Staging/production wrangler vars already set `ENABLE_ACCOUNTS=true` and `EMAIL_FROM=Encore <hello@encore.casa>` (domain must be verified in Resend — DKIM/SPF on `encore.casa`).

## Web (`apps/web`)

| Variable       | Required | Default                 | Description                                                    |
| -------------- | -------- | ----------------------- | -------------------------------------------------------------- |
| `VITE_API_URL` | No       | `http://localhost:8787` | API base in **dev**. Production builds use `''` (same origin). |

### Developer tools (client-only)

Enabled automatically during `npm run dev` (`import.meta.env.DEV`).

In production / preview builds, enable with:

- URL: `?devtools=1` (persists to `localStorage`), or
- Console: `localStorage.setItem('encore:devtools', '1')` then reload

Disable with `?devtools=0` or `localStorage.removeItem('encore:devtools')`.

When enabled, Stitch exposes a **Show solution** toggle (answer path overlay). Not a secret — just a local debug aid.

### Weave (pool + catalogue)

Weave uses SCOWL-derived dictionaries in `@encore/game-weave` and an offline pool:

```bash
npm run pool:generate
npm run pool:validate
npm run weave:catalogue
```

Catalogue artifact: `apps/web/public/catalogues/weave-v1.json`. Live daily/archive play uses `dailySeed` in the generate worker (same as Stitch). `GET /v1/puzzles/weave` and `puzzle_pool` / `daily_index` are unused on the player path.

### Stitch catalogue

Curated practice puzzles live at `apps/web/public/catalogues/stitch-v2.json` (served as `/catalogues/stitch-v2.json`).

Regenerate (default 400 easy / 400 medium / 200 hard):

```bash
npm run stitch:catalogue
```

Optional flags: `--easy=N --medium=N --hard=N --out=path --concurrency=N`.

## API / Worker (`.dev.vars*` at repo root)

| Variable                       | Required         | Description                                                                                        |
| ------------------------------ | ---------------- | -------------------------------------------------------------------------------------------------- |
| `ENVIRONMENT`                  | No               | `development` / `staging` / `production`                                                           |
| `VERSION`                      | No               | Synced by `version:sync`                                                                           |
| `SESSION_SECRET`               | Yes (prod)       | Session cookie signing                                                                             |
| `BETTER_AUTH_SECRET`           | When accounts on | Better Auth signing secret (falls back to `SESSION_SECRET`)                                        |
| `ENABLE_ACCOUNTS`              | No               | `false` local default; `true` on staging/production                                                |
| `DATABASE_URL`                 | Phase 4+         | Neon connection string                                                                             |
| `WEB_ORIGIN`                   | Deployed         | Site origin for CORS + auth redirects                                                              |
| `RESEND_API_KEY`               | When sending     | Resend API key for auth emails                                                                     |
| `EMAIL_FROM`                   | No               | Fallback from-address; staging/prod `Encore <hello@encore.casa>`                                   |
| `EMAIL_FROM_MAGIC`             | No               | Override; default `Encore <magic@encore.casa>`                                                     |
| `EMAIL_FROM_VERIFY`            | No               | Override; default `Encore <verify@encore.casa>`                                                    |
| `EMAIL_FROM_RESET`             | No               | Override; default `Encore <reset@encore.casa>`                                                     |
| `EMAIL_FROM_TRAFFIC`           | No               | Override; default `Encore Traffic <traffic@encore.casa>` (hourly new-visitor digest)               |
| Contact From (fixed)           | —                | `enquiry@encore.casa` / `bugreport@encore.casa` (not env-editable; admin edits **To** lists in DB) |
| `ADMIN_EMAILS`                 | No               | Comma-separated emails auto-elevated to `admin`                                                    |
| `DEVELOPER_EMAILS`             | No               | Comma-separated emails auto-elevated to `developer`                                                |
| `BETA_TESTER_EMAILS`           | No               | Comma-separated emails granted `is_beta_tester` (upgrade-only; staff roles do not imply beta)      |
| `ACCOUNT_DELETE_GRACE_DAYS`    | No               | Soft-delete grace before hard purge (default `14`)                                                 |
| `TURNSTILE_SITE_KEY`           | Prod recommend   | Cloudflare Turnstile site key (exposed via `/v1/auth/me`)                                          |
| `TURNSTILE_SECRET_KEY`         | Prod recommend   | Turnstile secret; required outside development when set gate                                       |
| `GOOGLE_CLIENT_ID`             | No               | Google OAuth client id (enables “Continue with Google”)                                            |
| `GOOGLE_CLIENT_SECRET`         | No               | Google OAuth client secret (sync via `secrets:sync`)                                               |
| `ENABLE_BILLING`               | No               | `true` to enable Encore Premium (Stripe Checkout + webhooks)                                       |
| `STRIPE_SECRET_KEY`            | Billing on       | Stripe secret or restricted key (`secrets:sync`)                                                   |
| `STRIPE_WEBHOOK_SECRET`        | Billing on       | Webhook signing secret for `POST /v1/billing/webhook`                                              |
| `STRIPE_PRICE_PREMIUM_MONTHLY` | Billing on       | Stripe Price id for £1.99/mo (plain Worker var)                                                    |
| `STRIPE_PUBLISHABLE_KEY`       | No               | Optional publishable key (Checkout redirect usually enough)                                        |
| `SUMMIT_SERVER_VERIFY`         | No               | `true`: re-simulate ranked Summit battles hourly (paid Workers)                                    |
| `SUMMIT_VERIFY_BATCH`          | No               | Battles re-simulated per cron run (default `20`)                                                   |
| `ANALYTICS_ALERT_EMAIL`        | No               | Resend destination for analytics alerts + weekly digests                                           |
| `TRAFFIC_ALERT_EMAIL`          | No               | Resend destination for hourly new-visitor digests (falls back to `ANALYTICS_ALERT_EMAIL`)          |
| `ANALYTICS_IP_SALT`            | No               | Optional salt for IP hashing (defaults unused; SHA-256 of IP)                                      |

### Encore Premium (Stripe)

Account-tied subscription with a **7-day free trial for eligible new subscribers**, then the monthly Price in Stripe (target £1.99 GBP). The web price is read from Stripe through `GET /v1/billing/offer`; never edit a separate UI price. The configured Price must be active, fixed, recurring monthly with interval count 1. Other routes: `GET /v1/billing/entitlement`, `POST /v1/billing/checkout`, `POST /v1/billing/checkout/confirm` (JSON `{ sessionId }`, signed-in owner only), `POST /v1/billing/portal`, `POST /v1/billing/webhook`. Web: `/premium` and Account. Premium gates catalogue **Generate more** / endless and Summit **free battles**; daily, archive and curated catalogue play stay free. See ADR `0016-encore-premium`. Register UK VAT before enabling Stripe Tax `automatic_tax`.

Before enabling `ENABLE_BILLING`, configure the monthly Price, webhook signing secret and Customer Portal in the same Stripe mode/account as the API key. Enable payment-method updates, invoice history and cancellation at period end in the Portal. Checkout requires payment details for the trial, and returning subscribers do not get another trial. Keep the checked-in staging and production flags off until this setup is verified.

Use a signed **snapshot** webhook destination at `/v1/billing/webhook` matching the pinned API version in `apps/api/src/lib/stripe.ts`. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed` and `invoice.payment_action_required`. Delivery receipts and subscription updates commit together. Failed processing returns 500 so Stripe retries; duplicate receipts are acknowledged. Subscription events retrieve current Stripe state under a per-subscription lock. Checkout return parameters alone never grant access.

### First-party analytics

Always-on essential product analytics (local/staging/prod). Client micro-batches to `POST /v1/analytics/ingest` (requires play session cookie). Admin UI: `/admin/product`. Cleanup:

```bash
npm run analytics:cleanup -- --days=3650
ENCORE_ENV=staging npm run analytics:cleanup -- --days=3650 --apply
```

Hourly Worker cron recomputes rollups, marks abandoned plays, and may email:

- `ANALYTICS_ALERT_EMAIL` — completion-drop alerts + Monday weekly digest
- `TRAFFIC_ALERT_EMAIL` (or `ANALYTICS_ALERT_EMAIL`) — **one** digest when new visitors arrived since the last send, from `traffic@encore.casa` (not one email per hit)

Admin Product KPIs (`/admin/product`): unique visitors, engagement % (≥1 `play.start`), bots blocked (ingest rejects).

### Roles

| Role        | Default | Admin panel (`/v1/admin/*`) | Notes                     |
| ----------- | ------- | --------------------------- | ------------------------- |
| `user`      | yes     | no                          | Every new account         |
| `admin`     | no      | yes                         | Site ops                  |
| `developer` | no      | yes                         | Engineering + admin panel |

Clients cannot set `role`. Elevate via allowlists above (upgrade-only on `/v1/auth/me` / session resolve) or the promote scripts (uses `.env` / `.env.staging` / `.env.production` `DATABASE_URL`):

```bash
npm run auth:promote:admin -- you@example.com
npm run auth:promote:admin:staging -- you@example.com
npm run auth:promote:admin:prod -- you@example.com
npm run auth:promote:developer -- you@example.com
npm run auth:promote:developer:staging -- you@example.com
npm run auth:promote:developer:prod -- you@example.com
```

Generic role set (including demote to `user`):

```bash
ENCORE_ENV=staging npm run auth:grant-role -- you@example.com developer
```

Beta tester membership (not a staff role; upgrade/revoke explicitly):

```bash
npm run auth:grant-beta -- you@example.com
npm run auth:grant-beta:staging -- you@example.com
npm run auth:revoke-beta:prod -- you@example.com
```

Or list emails in `BETA_TESTER_EMAILS` (upgrade-only on `/v1/auth/me`).

Active beta flag: `catalog.lattice` (Lattice 6×6 digit grid). Granted testers unlock daily/practice/archive on home. Generate curated catalogue with `npm run lattice:catalogue` → `apps/web/public/catalogues/lattice-v1.json`.

### Auth flows (`ENABLE_ACCOUNTS=true`)

| Flow                                 | Endpoint surface                                         | From-address              |
| ------------------------------------ | -------------------------------------------------------- | ------------------------- |
| Email + password (sign-up / sign-in) | Better Auth `/api/auth/*`                                | —                         |
| Email verification                   | BA + Resend                                              | `verify@encore.casa`      |
| Magic link sign-in                   | BA magicLink plugin                                      | `magic@encore.casa`       |
| Password reset                       | BA `sendResetPassword`                                   | `reset@encore.casa`       |
| Google OAuth                         | BA social provider (when `GOOGLE_*` set)                 | —                         |
| Turnstile + lockout + HIBP           | `POST /v1/auth/preflight` (+ `login-result`)             | —                         |
| Account settings                     | `/v1/account/*` + SPA `/account`                         | —                         |
| Guest claim after login              | `POST /v1/auth/claim` (claim-once → 409)                 | —                         |
| Sign-out                             | BA + `POST /v1/auth/sign-out` (rotates `encore_session`) | —                         |
| Contact form                         | `POST /v1/contact` + admin `/admin/contact`              | `enquiry@` / `bugreport@` |

Contact submissions are staff-only (`contact_submissions`, FORCE RLS, no `encore_app` grants). Notify **To** addresses are stored in `contact_notify_emails` and edited in the admin Contact page (default seed `Humzab1711@hotmail.com`). Submitters get a confirmation email with a ticket number (`ENQ-…` / `BUG-…`).

Password sign-in requires a verified email. Passwords: min 8 / max 128 + HIBP. Lockout: 10 failures / 10 minutes per email+IP. BA sessions expire in ~24 hours with `updateAge` rotation (5m); the web keepalive pings `/v1/auth/me` while the tab is visible and that endpoint forwards Better Auth `Set-Cookie` headers so the browser cookie jar stays warm. Canonical host is apex `encore.casa` (`www` → apex). Staging Worker crons are off. Anon play sessions (`encore_session` / `POST /v1/session`) stay separate from Better Auth sessions.

Stitch, Quilt, Weave, Lattice, and Glyph dailies use `dailySeed(gameId, date, difficulty)` in the generate worker. Play-state keys include that UTC date and difficulty. Glyph may honor `glyph_daily_overrides` via `GET /v1/puzzles/:game`. `daily_index` does **not** override client generation.

In `ENVIRONMENT=development` without `RESEND_API_KEY`, auth links are logged to the Worker console (dev from may be `onboarding@resend.dev`). Staging/production must send from `@encore.casa` only.

Local web: Vite proxies `/api/auth` and `/v1` → `http://127.0.0.1:8787` (not `localhost` — Wrangler listens on IPv4 only). Worker `run_worker_first` includes `/api/auth/*` so Static Assets do not swallow auth routes. Worker needs `nodejs_compat` (see `apps/api/wrangler.toml`).

Auth routes also use in-isolate `rateLimitAuth` (soft). For production edge-wide limits, configure Cloudflare Rate Limiting / WAF on `/api/auth/*` and sensitive `/v1/auth/*`.

Staging email smoke (three from-addresses):

```bash
SMOKE_EMAIL=you@example.com npm run smoke:auth:email
```

Admin **Devtools** (`/admin/devtools`) runs a developer-gated, non-destructive health suite against the Worker env (Neon, Resend domains, Turnstile siteverify, Stripe price when billing is on, HIBP, config). Each run is audit-logged (`devtools.health.run`), including production. That is separate from:

- `npm run doctor` / `secrets:check*` (local presence only)
- Email smoke (`POST /v1/admin/email/smoke` or `smoke:auth:email`) which **sends** real mail
- Client `?devtools=1` cheat overlay on play pages (not RBAC)

### Resend domain (`encore.casa`)

DNS (Cloudflare zone, DNS-only / not proxied):

| Type | Name                | Value                                                 |
| ---- | ------------------- | ----------------------------------------------------- |
| TXT  | `resend._domainkey` | DKIM public key from Resend                           |
| MX   | `send`              | `feedback-smtp.eu-west-1.amazonses.com` (priority 10) |
| TXT  | `send`              | `v=spf1 include:amazonses.com ~all`                   |

Verify in Resend dashboard or `POST /domains/{id}/verify`. Until status is **verified**, sending from `@encore.casa` may fail.

## Third-party (optional)

| Variable            | Used by                                                                          |
| ------------------- | -------------------------------------------------------------------------------- |
| `RESEND_API_KEY`    | Auth emails (magic / verify / reset) when accounts on                            |
| `ANTHROPIC_API_KEY` | `release:board` (Claude rewrite; falls back without)                             |
| `HERALD_API_URL`    | Reserved for a future remote What’s New editor (v1 uses static `whats-new.json`) |

## Production go-live (ops)

See [docs/launch-checklist.md](docs/launch-checklist.md). Minimum:

1. Distinct production secrets in `.dev.vars.production` + `secrets:sync:prod`
2. Turnstile site + secret keys; Resend domain verified for `@encore.casa`
3. Cloudflare Rate Limiting / WAF rules on `/api/auth/*` and `/v1/auth/*`
4. `db:migrate:prod` (no seed); promote admin emails
5. Staging smoke, then tag deploy (`v*`) or `deploy:prod`

## Setup flow

`npm run setup` runs `setup:env:merge` → `setup:dev-vars:merge` → `keys:generate` → `db:prepare` → `rules:sync` → `ignore:sync` → `doctor`.

## Database clear / reset

| Command                       | What it does                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------- |
| `npm run db:clear:test`       | Removes `@seed.encore.local` demo users (+ cascaded LB) and stub `daily_index`  |
| `npm run db:clear:all -- yes` | Truncates all app tables; keeps schema + migrations. **Blocked on production.** |
| `npm run db:reset`            | `clear:all` + migrate (empty slate)                                             |
| `npm run db:reset:seed`       | Same as reset, then `db:seed`                                                   |

Preview: `npm run db:clear:test -- preview` / `npm run db:clear:all -- preview`. Staging: `ENCORE_ENV=staging npm run db:clear:test -- yes`. Never wipe production — use a Neon branch or restore.
