# 6. Zip solution model

Date: 2026-07-07

## Status

Accepted (implemented Phase 5; amended 2026-07-22 for end-on-K)

## Context

Zip is the first real Encore game and establishes patterns for Patches and Wend: Hamiltonian-path generation, drag-to-trace play, and uniqueness via the shared `GameModule` contract.

Players expect the line to **finish on the last number**, not wander through unlabeled cells after K.

## Decision

- A Zip **solution** is a **Hamiltonian path** over the full grid graph (orthogonal adjacency minus wall edges).
- The path **starts** at the cell labelled **1** and **ends** at the cell labelled **K** (highest waypoint) — both Hamiltonian endpoints are clues.
- Waypoints must be visited in **strictly increasing label order** during play; there are **no cells after K**.
- **Walls** are undirected blocked edges that never appear on the intended solution path.
- Generation uses **backbite** mixing from a snake seed, dense clue placement (always including both endpoints), then **minimise-while-unique** with a per-band waypoint floor (endpoints never removed).
- Uniqueness is verified with `solve(puzzle, 2).length === 1` via DFS with connectivity and degree pruning.
- `generatorVersion` **2** encodes this end-on-K model; decode still accepts version **1** payloads.

## Difficulty bands (product decision)

Difficulty is a **size / clue / wall target**, not a hard `gradeDifficulty` reseed loop:

| Band   | Grid | Waypoint floor–ceil | Walls |
| ------ | ---- | ------------------- | ----- |
| easy   | 5×5  | 5–7                 | 0–2   |
| medium | 6×6  | 5–6                 | 1–3   |
| hard   | 7×7  | 4–6                 | 2–5   |

`gradeDifficulty` remains available for analytics/catalogue quality scoring. Dailies always use `dailySeed(gameId, date, difficulty)` — `daily_index.seed` is optional ops metadata and does not override client generation.

## Consequences

- Zip reuses ui-kit `GridBoard` + `usePointerInput` for drag-trace and tap-to-extend.
- Future path games share the same solver pruning patterns and renderer overlay model.
- Filling the grid always means finishing on the final numbered cell.
- Infinite practice remains available via seeded `practiceSeed` / `dailySeed` + deterministic generation.
- Soft band gating keeps practice/daily generation snappy; felt difficulty scales primarily with grid size.
