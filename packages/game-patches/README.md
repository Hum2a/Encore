# `@encore/game-patches`

Rectangle-tiling puzzle: partition the grid into rectangles that match size/shape clues at seeds.

## Model

- `generatorVersion` **1** — bipartition generation + exact-cover uniqueness (ADR `0013`)
- Min region area **2** (no size-1 clues)
- Deterministic `generate({ seed, difficulty })` via `makeRng` only

## Public API

```ts
import { patchesGameModule, encode, decode } from '@encore/game-patches';
```

Implements `GameModule` from `@encore/engine-core`.

## Catalogue

```bash
npm run patches:catalogue
```

Writes `apps/web/public/catalogues/patches-v1.json`.

## Dailies

`dailySeed('patches', isoDate, difficulty)`. See [`encore-patches-spec.md`](../../encore-patches-spec.md).
