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
├── apps/web      React + Vite (Cloudflare Pages)
├── apps/api      Hono (Cloudflare Workers)
├── packages/     shared, engine-core, ui-kit
└── tooling/      pool-generator (Wend)
```

## Docs

- [Documentation index](docs/index.md)
- [ENV.md](ENV.md)
- [AGENTS.md](AGENTS.md)
- [ADRs](docs/decisions/)

## Phase

**P2** complete — `shared` contracts + `engine-core` (RNG, grid, GameModule, uniqueness harness). Next: **P3** (`ui-kit` + app shells).
