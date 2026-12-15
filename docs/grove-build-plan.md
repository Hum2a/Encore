# Grove build plan

Grove is the plant sibling of Kinship. The public name is Grove. Metaflora is only the home-tab label. See [ADR 0026](decisions/0026-grove-plant-taxonomy.md).

## Scope

- Package `@encore/game-grove`: types, curated `plants-v1` (151 species), frozen GBIF snapshot, `GameModule`, share text, Merkle guess library.
- Routes on the existing host: `/grove`, `/grove/practice`, `/grove/archive`, `/grove/d/:date`, `/grove/catalogue`.
- Renderer cloned from Kinship and retargeted: mystery plant, 20 guesses, `--encore-grove-*` tokens.
- Guess library: pinned GBIF Backbone `2023-08-28`, kingdom key `6`, new shards under `apps/web/public/catalogues/grove-library/`. Curated spellings override those ids. Kinship files stay untouched.
- No `engine-core` change and no database migration.

## Bands

| Band   | Species | Daily                              |
| ------ | ------: | ---------------------------------- |
| easy   |      60 | `dailySeed('grove', date, 'easy')` |
| medium |      56 | same six rules, own band           |
| hard   |      35 | same                               |

Catalogue tokens walk the band in list order.

## Commands

```bash
node scripts/grove-taxonomy.mjs --output=packages/game-grove/src/taxonomy-v1.json
npm run grove:catalogue
npm run grove:library -- --input=<path-to-simple.txt.gz>
```

The Backbone dump is not stored in the repo. Download the `2023-08-28` `simple.txt.gz` once, then run the library script. It refuses an existing output directory, manifest or root.

## Tests

`packages/game-grove` pins the snapshot hash, one daily per band, catalogue coverage, share encode/decode, and the rule that a library witness cannot be the answer. `e2e/game-grove.spec.ts` covers a practice win, a hint, give-up, and the tree.
