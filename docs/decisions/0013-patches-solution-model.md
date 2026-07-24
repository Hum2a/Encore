# 13. Patches solution model

Date: 2026-07-24

## Status

Accepted

## Context

Patches is Encore’s rectangle-tiling exact-cover game. It must satisfy the same hard invariants as Zip: pure deterministic `generate(seed, version)`, unique solutions, and a game-agnostic `GameModule` with client Web Worker generation (not Wend’s offline pool).

Players place one axis-aligned rectangle per seed clue; the board is solved when rectangles form an exact cover matching all clue constraints.

## Decision

- A Patches **solution** is an ordered list of axis-aligned rectangles, one per clue, that partition the grid (exact cover).
- Each clue has a seed cell that must lie inside its rectangle, plus optional **size** (area) and **shape class** (`square` | `wide` | `tall` | `any`).
- Generation: seeded recursive bipartition → place one seed per region → reveal size/shape by difficulty band → accept only if `solve(cap=2).length === 1`.
- Uniqueness is exact-cover backtracking over candidate rectangles per clue.
- Delivery is **client-gen** like Zip (`generate` in a Worker); `generatorVersion` **1** is pinned.
- Difficulty is primarily **grid size + clue density** (easy 5×5, medium 6×6, hard 7×7), with soft uniqueness retries via `retrySeed`. `gradeDifficulty` remains for analytics/catalogue scoring.
- **Minimum region area is 2** (no size-1 clues). Shape is shown by seed chip geometry; size by a numeral on the chip.

## Consequences

- `@encore/game-patches` implements `GameModule`; web/API stay game-agnostic via registry.
- Board uses `GridBoard` + `usePointerInput` with rAF region overlay and colourblind patterns/labels.
- Daily / practice / archive / curated catalogue reuse existing shell and leaderboard tables (`game_id = 'patches'`; catalogue tokens `patches-cat-v1-…`).
- No Wend pool/cron for Patches v1.
