# 28. Meld number merge

Date: 2026-11-28

## Status

Accepted

## Context

Meld is a public grid: drag a numbered tile onto an equal orthogonal neighbour until one tile remains. Wildcards (`+2`, `+4`, `x2`) merge with a number and never with each other. Equal-number merges commute, so the same board has many finish orders. The shared "exactly one solution" rule does not describe that.

## Decision

Meld ships as `@encore/game-meld` (`gameId: meld`) on the public catalog. `catalog.meld` is `public` and is not a gate.

- Generator version starts at 1. Seeds use `dailySeed` / `practiceSeed`.
- Every board is built by reverse-splitting one root tile, then accepted only when that finish replays and the solver clears it inside the generate budget.
- `isUnique` means the board is solvable. It does not mean one canonical merge order.
- Shapes: easy 3x3 with 8 tiles and no wildcards, medium 4x4 with 12 tiles and one wildcard, hard 5x5 with 14 tiles and two wildcards.
- Catalogue is `meld-v1` (40 easy, 40 medium, 20 hard), from `npm run meld:catalogue`.
- A stuck board is not a failed daily. Undo is the way out. No schema change.

## Consequences

- Anyone can open Meld. A beta account is not required.
- Other games keep the single-solution rule. This exception is Meld only.
