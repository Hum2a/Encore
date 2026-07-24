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
- Weave is the exception: offline pool indexed by date, still deterministic per pool entry.
