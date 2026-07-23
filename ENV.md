# Environment variables

Encore uses **separate files per environment** (local / staging / production). Real values are never committed.

## File map

| Env | Node tooling (DB, scripts) | Worker secrets (source of truth) |
| --- | -------------------------- | -------------------------------- |
| Local | [`.env`](.env.example) | [`.dev.vars`](.dev.vars.example) |
| Staging | [`.env.staging`](.env.staging.example) | [`.dev.vars.staging`](.dev.vars.staging.example) |
| Production | [`.env.production`](.env.production.example) | [`.dev.vars.production`](.dev.vars.production.example) |

Committed templates: `.env.example`, `.env.staging.example`, `.env.production.example`, `.dev.vars.example`, `.dev.vars.staging.example`, `.dev.vars.production.example`.

`setup:dev-vars:merge` also **mirrors** root `.dev.vars*` → `apps/api/.dev.vars*` so Wrangler can read them next to `wrangler.toml`.

```bash
npm run setup:env:merge          # create/fill .env, .env.staging, .env.production
npm run setup:dev-vars:merge     # create/fill .dev.vars, .dev.vars.staging, .dev.vars.production (+ mirror)
npm run setup:env:seed           # copy local secrets into staging/production files
npm run keys:generate            # fill missing SESSION_SECRET / BETTER_AUTH_SECRET in all
```

Prefer **distinct** secrets for production (edit `.env.production` / `.dev.vars.production` after seeding).

`db:migrate:staging` / `db:migrate:prod` load `.env.staging` / `.env.production` via `ENCORE_ENV`.
`secrets:sync:staging` reads `.dev.vars.staging` (same for production).

## Topology (deployed)

One Cloudflare Worker per environment serves the Vite SPA (Static Assets) and the Hono API:

| Env        | Hostname                   | Worker name         |
| ---------- | -------------------------- | ------------------- |
| Staging    | `https://staging.encore.casa` | `encore-staging` |
| Production | `https://encore.casa`      | `encore-production` |

API is same-origin: `https://encore.casa/v1/...` (no separate API Worker or Pages project).

```bash
npm run deploy:staging
npm run deploy:prod
```

Secrets — sync the matching root `.dev.vars.<env>` file:

```bash
npm run secrets:sync:staging   # .dev.vars.staging → encore-staging
npm run secrets:sync:prod      # .dev.vars.production → encore-production
npm run secrets:sync -- all
npm run secrets:sync -- staging preview
```

Uploads non-empty allowlisted keys only: `SESSION_SECRET`, `BETTER_AUTH_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `CRON_SECRET`. Plain wrangler `[vars]` (`ENABLE_ACCOUNTS`, `EMAIL_FROM`, `WEB_ORIGIN`, …) are not secrets.

Staging/production wrangler vars already set `ENABLE_ACCOUNTS=true` and `EMAIL_FROM=Encore <hello@encore.casa>` (domain must be verified in Resend — DKIM/SPF on `encore.casa`).

## Web (`apps/web`)

| Variable       | Required | Default                 | Description                                      |
| -------------- | -------- | ----------------------- | ------------------------------------------------ |
| `VITE_API_URL` | No       | `http://localhost:8787` | API base in **dev**. Production builds use `''` (same origin). |

### Developer tools (client-only)

Enabled automatically during `npm run dev` (`import.meta.env.DEV`).

In production / preview builds, enable with:

- URL: `?devtools=1` (persists to `localStorage`), or
- Console: `localStorage.setItem('encore:devtools', '1')` then reload

Disable with `?devtools=0` or `localStorage.removeItem('encore:devtools')`.

When enabled, Zip exposes a **Show solution** toggle (answer path overlay). Not a secret — just a local debug aid.

### Zip catalogue

Curated practice puzzles live at `apps/web/public/catalogues/zip-v2.json` (served as `/catalogues/zip-v2.json`).

Regenerate (default 400 easy / 400 medium / 200 hard):

```bash
npm run zip:catalogue
```

Optional flags: `--easy=N --medium=N --hard=N --out=path --concurrency=N`.

## API / Worker (`.dev.vars*` at repo root)

| Variable             | Required         | Description                                             |
| -------------------- | ---------------- | ------------------------------------------------------- |
| `ENVIRONMENT`        | No               | `development` / `staging` / `production`                |
| `VERSION`            | No               | Synced by `version:sync`                                |
| `SESSION_SECRET`     | Yes (prod)       | Session cookie signing                                  |
| `BETTER_AUTH_SECRET` | When accounts on | Magic-link token hashing (falls back to session)        |
| `ENABLE_ACCOUNTS`    | No               | `false` local default; `true` on staging/production     |
| `DATABASE_URL`       | Phase 4+         | Neon connection string                                  |
| `WEB_ORIGIN`         | Deployed         | Site origin for CORS + magic-link URLs                  |
| `RESEND_API_KEY`     | When sending     | Resend API key for magic-link email                     |
| `EMAIL_FROM`         | No               | Default locally `Encore <onboarding@resend.dev>`; deployed `Encore <hello@encore.casa>` |

When `ENABLE_ACCOUNTS=true` and `RESEND_API_KEY` is set, `POST /v1/auth/sign-in/email` sends a magic link to `{WEB_ORIGIN}/auth/verify`. In `ENVIRONMENT=development` without `RESEND_API_KEY`, the link is logged to the Worker console instead.

### Resend domain (`encore.casa`)

DNS (Cloudflare zone, DNS-only / not proxied):

| Type | Name | Value |
| ---- | ---- | ----- |
| TXT | `resend._domainkey` | DKIM public key from Resend |
| MX | `send` | `feedback-smtp.eu-west-1.amazonses.com` (priority 10) |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` |

Verify in Resend dashboard or `POST /domains/{id}/verify`. Until status is **verified**, sending from `@encore.casa` may fail.

## Third-party (optional)

| Variable            | Used by                                              |
| ------------------- | ---------------------------------------------------- |
| `RESEND_API_KEY`    | Magic-link email when accounts are enabled           |
| `ANTHROPIC_API_KEY` | `release:board` (Claude rewrite; falls back without) |
| `HERALD_API_URL`    | What's New surface (future)                          |

## Setup flow

`npm run setup` runs `setup:env:merge` → `setup:dev-vars:merge` → `keys:generate` → `db:prepare` (stub) → `rules:sync` → `ignore:sync` → `doctor`.
