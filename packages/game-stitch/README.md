# `@encore/game-stitch`

Number-path fill puzzle: orthogonal Hamiltonian path from waypoint **1** through every cell, ending on **K**.

## Model

- `generatorVersion` **2** — end-on-K (ADR `0006`)
- Walls are undirected blocked edges off the intended path
- Deterministic `generate({ seed, difficulty })` via `makeRng` only

## Difficulty bands (soft)

| Band   | Grid | Waypoints | Walls |
| ------ | ---- | --------- | ----- |
| easy   | 5×5  | 5–7       | 0–2   |
| medium | 6×6  | 5–6       | 1–3   |
| hard   | 7×7  | 4–6       | 2–5   |

Bands are **size / clue / wall targets**, not a hard solver-grade reseed. `gradeDifficulty` is for analytics and catalogue quality scores.

## Public API

```ts
import { stitchGameModule, encode, decode, legalExtends } from '@encore/game-stitch';
```

Implements `GameModule` from `@encore/engine-core` (generate, solve, play, hint, encode/decode).

## Catalogue

```bash
npm run stitch:catalogue
```

Writes `apps/web/public/catalogues/stitch-v2.json` with encoded puzzles + `qualityScore`.

## Dailies

Always `dailySeed('stitch', isoDate, difficulty)`. `daily_index` rows are optional archive/history metadata and do **not** override generation.
