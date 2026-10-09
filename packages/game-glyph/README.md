# `@encore/game-glyph`

Encore **Glyph** - letter-mark dailies (classic / Duo / Trio). Own IP.

## Status

Beta (`catalog.glyph`). Variants share one engine; each has its own `gameId`.

| Preset  | Id           | Boards | Guesses |
| ------- | ------------ | ------ | ------- |
| classic | `glyph`      | 1      | 6       |
| duo     | `glyph-duo`  | 2      | 7       |
| trio    | `glyph-trio` | 3      | 8       |

- **generatorVersion:** 1
- Difficulty bands are answer rarity, not length
- Dictionaries: SCOWL-derived 5-letter answer vs validity lists under `src/dictionary/`

```ts
import { glyphGameModule, glyphDuoGameModule, GLYPH_PRESETS } from '@encore/game-glyph';
```

Always `dailySeed('glyph', isoDate, difficulty)` (or `glyph-duo` / `glyph-trio`).

## Catalogue

```bash
# Default: all presets, 80 easy + 80 medium + 40 hard
npm run glyph:catalogue

# One preset
npm run glyph:catalogue -- --preset=duo --easy=10 --medium=10 --hard=5
```
