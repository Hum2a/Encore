# `@encore/game-quilt`

Rectangle-tiling puzzle: partition the grid into rectangles that match size/shape clues at seeds.

## Model

- `generatorVersion` **1** — bipartition generation + exact-cover uniqueness (ADR `0013`)
- Min region area **2** (no size-1 clues)
- Deterministic `generate({ seed, difficulty })` via `makeRng` only

## Public API

```ts
import { quiltGameModule, encode, decode } from '@encore/game-quilt';
```

Implements `GameModule` from `@encore/engine-core`.

## Catalogue

```bash
npm run quilt:catalogue
```

Writes `apps/web/public/catalogues/quilt-v1.json`.

## Dailies

`dailySeed('quilt', isoDate, difficulty)`. See [`encore-quilt-spec.md`](../../encore-quilt-spec.md).
