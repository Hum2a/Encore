# Contributing to Encore

## Setup

```bash
npm run setup
npm run dev
```

Web: http://localhost:5173 — API: http://localhost:8787/v1/healthz

## Before you push

```bash
npm run check && npm run test:ci && npm run build
```

Definition of done also includes drift checks: `rules:check`, `ignore:check`, `version:sync --check`.

## Conventions

- Follow [AGENTS.md](AGENTS.md): deterministic generators, uniqueness, game-agnostic `GameModule`, pointer input via `usePointerInput`.
- Scripts use `<domain>:<action>` (see root `package.json`).
- Path aliases `@encore/…`; no deep relative imports across packages.
- New logic needs Vitest tests; schema changes need migrations.

## Changesets & releases

1. **CI path:** open a PR with a changeset (`npm run changeset` or `npm run release:patch`), merge → Version PR → merge → tag with `npm run release` or a GitHub Release `v*`.
2. **Local cut:** `npm run release:cut -- --minor` (or `--patch` / `--major`) commits version bumps; optional `--push`. Then tag / deploy.

User-facing notes: `npm run release:board` → review → `npm run release:board -- --approve` (writes `apps/web/public/whats-new.json`).

## Secrets

Never commit `.env`, `.dev.vars`, or generated keys. See [ENV.md](ENV.md) and [SECURITY.md](SECURITY.md).

## IP

Own genres, names, and puzzles only — no third-party puzzle brands or assets.
