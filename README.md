# Encore

Infinite practice + replay-any-day for a family of daily grid logic puzzles.

## Quick start

```bash
npm install
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:8787/v1/healthz

## Scripts

| Script     | Description                                   |
| ---------- | --------------------------------------------- |
| `dev`      | Start web + API (concurrently)                |
| `build`    | Build all workspaces                          |
| `check`    | typecheck + lint + format + unit tests + size |
| `ship-it`  | `check` + ready-to-push banner                |
| `doctor`   | Verify Node version and tooling               |
| `clean`    | Remove build artifacts                        |
| `reset`    | clean + reinstall                             |
| `test:e2e` | Playwright (mobile + desktop)                 |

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

- [Specification](<encore-specification%20(1).md>)
- [Build prompts](<encore-build-prompts%20(1).md>)
- [ENV.md](ENV.md)
- [ADRs](docs/decisions/)

## Phase

**P0** — workspaces, tooling, hello-world web + API. Run `npm run check && npm run build && npm run test:e2e` before moving to P1.
