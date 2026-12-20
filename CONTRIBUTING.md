# Contributing to Encore

<p align="center">
  <a href="README.md">Encore</a>
  &nbsp;·&nbsp;
  <a href="docs/index.md">Docs</a>
  &nbsp;·&nbsp;
  <a href="AGENTS.md">AGENTS.md</a>
  &nbsp;·&nbsp;
  <a href="SECURITY.md">Security</a>
</p>

## Setup

```bash
npm run setup
npm run dev
```

|     |                                  |
| --- | -------------------------------- |
| Web | http://localhost:5173            |
| API | http://localhost:8787/v1/healthz |

## Before you push

```bash
npm run check && npm run test:ci && npm run build
```

> [!IMPORTANT]
> Definition of done also includes drift checks: `rules:check`, `ignore:check`, `version:sync --check`.

## Conventions

|            |                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Invariants | [AGENTS.md](AGENTS.md): deterministic generators, uniqueness, game-agnostic `GameModule`, pointer input via `usePointerInput` |
| Scripts    | `<domain>:<action>` (see root `package.json`)                                                                                 |
| Imports    | Path aliases `@encore/…`; no deep relative imports across packages                                                            |
| Tests      | New logic needs Vitest tests; schema changes need migrations                                                                  |

## Changesets and releases

1. **CI path:** open a PR with a changeset (`npm run changeset` or `npm run release:patch`), merge → Version PR → merge → tag with `npm run release` or a GitHub Release `v*`.
2. **Local cut:** `npm run release:cut -- --minor` (or `--patch` / `--major`) commits version bumps; optional `--push`. Then tag / deploy.

User-facing notes: `npm run release:board` → review → `npm run release:board -- --approve` (writes `apps/web/public/whats-new.json`).

## Secrets

> [!CAUTION]
> Never commit `.env`, `.dev.vars`, or generated keys. See [ENV.md](ENV.md) and [SECURITY.md](SECURITY.md).

## IP

> [!NOTE]
> Own genres, names, and puzzles only. No third-party puzzle brands or assets.
