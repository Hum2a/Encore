# 21. Polar, Crest, Rung, and Needle

Date: 2026-09-21

## Status

Accepted

## Context

Stitch, Quilt, Weave, and Lattice already cover path fill, rectangle tiling, word paths, and a 6x6 digit grid. The catalog still listed four grid-logic titles as coming soon: Polar, Crest, Rung, and Needle. They needed the same contract as Lattice: pure `generate(seed, version)`, exactly one solution, a play board, and a curated catalogue, shipped first as closed beta.

## Decision

Each title is its own `@encore/game-*` module and stays off the public catalog until its beta flag is flipped.

| Game   | `gameId` | Flag             | Rules                                                                     |
| ------ | -------- | ---------------- | ------------------------------------------------------------------------- |
| Polar  | `polar`  | `catalog.polar`  | Two tiles. Balanced rows and columns. No three identical tiles in a line. |
| Crest  | `crest`  | `catalog.crest`  | Marks that share no row, column, or diagonal. Some marks are given.       |
| Rung   | `rung`   | `catalog.rung`   | One-letter steps between two shown words. One chain of the shown length.  |
| Needle | `needle` | `catalog.needle` | Visible member words and a closed list of categories. One fit.            |

- Generator version starts at 1. Seeds use `dailySeed` / `practiceSeed` with the new `gameId`.
- Catalogues are `polar-v1`, `crest-v1`, `rung-v1`, and `needle-v1` (40 easy, 40 medium, 20 hard).
- Encoded puzzles omit Rung's middle words and Needle's category id.
- No schema change. `game_id` is already a free string.

## Consequences

- Beta testers need the matching flag. Staff roles do not unlock these games on their own.
- Public launch is a later flag flip to `public`, not a generator change.
- Rung's dictionary is a copied 4-letter slice. It does not import `@encore/game-weave`.
