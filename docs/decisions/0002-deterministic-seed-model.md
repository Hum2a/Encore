# 2. Deterministic seed model

Date: 2026-07-07

## Status

Accepted

## Context

Encore puzzles must be byte-identical across devices, rebuilds, and time. Daily, practice, and archive modes all derive boards from seeds — we do not store puzzle grids (except Weave's pre-validated pool).

## Decision

- Every generator is a pure function: `generate(seed, generatorVersion)`.
- Randomness comes only from `makeRng(seed)` in `engine-core` (seeded PRNG).
- Ban `Math.random` and `Date.now` in generation paths (lint-enforced).
- Seeds are derived via `dailySeed(gameId, isoDate, difficulty)` and `practiceSeed(gameId, token)`.
- Each game pins `generatorVersion`; changes affect future dates only.

## Consequences

- No puzzle storage for Stitch/Quilt; infinite practice is free.
- Golden snapshot tests guard generator drift.

## Addendum (2026-09-19)

Live dailies for Stitch, Quilt, Weave, Lattice, and Glyph are `dailySeed(gameId, utcIsoDate, difficulty)` plus client `generate`. Weave's `puzzle_pool` / `daily_index` are not used on the play path. Glyph staff overrides remain in `glyph_daily_overrides`. Daily IndexedDB keys include the UTC date and difficulty so a leftover save cannot become tomorrow's board.
