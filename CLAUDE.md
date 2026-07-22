<!-- do not edit — generated from AGENTS.md -->

# Encore — Agent Instructions

> Single source of truth for AI coding agents. Run `npm run rules:sync` after edits.

## Project

**Encore** — infinite practice + replay-any-day for daily grid logic puzzles (Zip, Patches, Wend). TypeScript monorepo: React+Vite web, Hono Workers API, Neon+Drizzle, npm workspaces + Turborepo.

## Hard invariants (never violate)

### Determinism

- `generate(seed, version)` is **pure**: same `(seed, version)` ⇒ byte-identical board everywhere, forever.
- **Only** seeded PRNG (`makeRng` in `engine-core`) — **no** `Math.random`, `Date.now`, locale, or unstable iteration in generation paths (lint-enforced in `engine-core` and `game-*`).
- Seeds: `dailySeed(gameId, isoDate, difficulty)`, `practiceSeed(gameId, token)`.
- Generator versions are pinned; never mutate shipped output.

### Uniqueness

- Every published puzzle has exactly one solution: `solve(puzzle, cap=2).length === 1`.
- The `makeUnique` harness in `engine-core` enforces this in CI.
- If a game needs an `engine-core` change, the contract was incomplete — fix the contract, not the game.

### Game-agnostic core

- Games implement `GameModule<Puzzle, Solution, Move, PlayState>` — no game logic in `apps/web` or `apps/api`.
- App and API use the game registry (`register` / `getGame` / `listGames`).
- New game = one module + one renderer; no engine changes.

### One input codepath

- All pointer/mouse/touch/pen input goes through `usePointerInput` (Pointer Events only).
- Games never touch raw DOM events.
- Board overlay renders via `requestAnimationFrame` — not React re-render per move.

## Conventions

- **Package manager:** npm workspaces. Scripts: `<domain>:<action>` (bare only for aggregates: `dev`, `build`, `check`, `ship-it`, `doctor`, `setup`).
- **Structure:** feature/domain folders; shared types only in `packages/shared`; framework-agnostic cores separate from adapters.
- **Imports:** path aliases `@encore/...`; barrels via `index.ts`; no deep `../../..` imports.
- **Naming:** kebab-case files, PascalCase components; tests co-located.
- **DB:** Drizzle is source of truth; RLS forced on every table (Phase 4+).
- **Auth:** anon signed-cookie sessions; passwordless magic link (Resend) + guest claim, flagged `ENABLE_ACCOUNTS`.
- **Secrets:** never committed, never in client bundle, never in Cursor context.
- **Docs:** update README/ENV/ADR in the same change as meaningful decisions.
- **Definition of done:** `npm run check && npm run test:ci && npm run build` green; drift checks (`rules:check`, `ignore:check`, `version:sync --check`) pass.

## IP & branding

Own genres, own names, own puzzles. No third-party puzzle names, logos, colours, or content.

## Phases

- **P0–P4:** platform (this repo's build prompts) — no game logic until game specs.
- **P5+:** Zip, Patches, Wend each implement `GameModule` per their spec.

## When editing

1. Match surrounding code style and abstractions.
2. Minimize scope — focused diffs only.
3. New logic needs Vitest tests; schema changes need migrations + `test:rls` (when DB exists).
4. Run `rules:sync` and `ignore:sync` after changing this file or ignore base.
5. Never commit `.env`, `.dev.vars`, or generated keys.
