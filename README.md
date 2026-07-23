# Encore

![version](https://img.shields.io/badge/version-0.0.1-blue)

Infinite practice + replay-any-day for a family of daily grid logic puzzles.

## Quick start

```bash
npm run setup
npm run dev
```

`setup` is idempotent: installs deps, merges env templates, generates signing keys, syncs agent rules, and runs doctor.

- Web: http://localhost:5173
- API: http://localhost:8787/v1/healthz

## Scripts

| Script          | Description                                      |
| --------------- | ------------------------------------------------ |
| `setup`         | One-command bootstrap (env, keys, rules, doctor) |
| `dev`           | Start web + API (concurrently)                   |
| `build`         | Build all workspaces                             |
| `check`         | typecheck + lint + format + unit tests + size    |
| `ship-it`       | `check` + ready-to-push banner                   |
| `doctor`        | Verify Node version and tooling                  |
| `test:e2e`      | Playwright (mobile + desktop)                    |
| `rules:sync`    | Regenerate agent files from `AGENTS.md`          |
| `ignore:sync`   | Regenerate ignore files from base list           |
| `changeset`     | Author a changeset for release                   |
| `version`       | Bump versions + sync VERSION constants           |
| `release:board` | Draft Herald release notes                       |

See `package.json` for the full `<domain>:<action>` script surface.

## Structure

```
encore/
├── apps/web      React + Vite (SPA assets on the Worker)
├── apps/api      Hono + Static Assets (unified Cloudflare Worker)
├── packages/     shared, engine-core, ui-kit
└── tooling/      pool-generator (Wend)
```

## Deploy

Staging / production are a **single Worker** each (`encore-staging` / `encore-production`) on `staging.encore.casa` and `encore.casa` — SPA + `/v1` API, no Pages.

```bash
npm run deploy:staging
npm run deploy:prod
npm run secrets:sync:staging   # push .dev.vars.staging → Worker
```

See [ENV.md](ENV.md) for per-env `.env` / `.dev.vars` files, secrets, and hostnames.

## Docs

- [Documentation index](docs/index.md)
- [ENV.md](ENV.md)
- [AGENTS.md](AGENTS.md)
- [ADRs](docs/decisions/)

## Phase

Platform through **P4+** (persistence, Better Auth, RLS, admin, analytics) is in place. Auth hardening (account settings, abuse controls, short sessions, optional Google / MFA) ships with migrations `0005`–`0006`. Games (Zip + Wend live; Patches TBD) remain guest-playable.
