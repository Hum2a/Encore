# 6. Zip solution model

Date: 2026-07-07

## Status

Accepted (implemented Phase 5)

## Context

Zip is the first real Encore game and establishes patterns for Patches and Wend: Hamiltonian-path generation, drag-to-trace play, and uniqueness via the shared `GameModule` contract.

## Decision

- A Zip **solution** is a **Hamiltonian path** over the full grid graph (orthogonal adjacency minus wall edges).
- The path **starts** at the cell labelled **1** (waypoint 1 sits on a path endpoint).
- Waypoints must be visited in **strictly increasing label order** during play; remaining cells may follow the highest label until the grid is filled.
- **Walls** are undirected blocked edges that never appear on the intended solution path.
- Generation uses **backbite** mixing from a snake seed, dense clue placement, then **minimise-while-unique** with a per-band waypoint floor.
- Uniqueness is verified with `solve(puzzle, 2).length === 1` via DFS with connectivity and degree pruning.

## Consequences

- Zip reuses ui-kit `GridBoard` + `usePointerInput` for drag-trace and tap-to-extend.
- Future path games share the same solver pruning patterns and renderer overlay model.
- `generatorVersion` 1 encodes puzzles as base64url varint blobs; bump version only when encoding or rules change.
