# @encore/game-grove

Grove: guess the mystery plant. Each guess reveals the deepest shared taxonomic rank, and the revealed taxa draw a tree. Hints open the next rank and do not spend a guess.

This package is pure. The web renderer lives in `apps/web`.

## Play

|               |                                                                             |
| ------------- | --------------------------------------------------------------------------- |
| Guesses       | 20                                                                          |
| Hints         | Next rank, through genus. Free.                                             |
| Bands         | `easy` (60), `medium` (56), `hard` (35)                                     |
| Answers       | One curated species per puzzle                                              |
| Other guesses | Any accepted Plantae species in the pinned GBIF dump, with a Merkle witness |

`dailySeed('grove', isoDate, difficulty)` picks the species. Catalogue practice enumerates each band so every curated plant appears once (`grove-cat-v1-<band>-NNNN`). `generatorVersion` is 1.

## Data

`data/plants-v1.txt` is the authored list (`Common|Scientific|band|aliases`). `node scripts/grove-taxonomy.mjs --output=packages/game-grove/src/taxonomy-v1.json` resolves each scientific name against the GBIF Backbone. The script refuses to overwrite a snapshot.

`npm run grove:library` filters the pinned `2023-08-28` Backbone dump to kingdom key `6` (Plantae) and writes gzip shards, a manifest and the compact Merkle root. It refuses to touch Kinship paths or overwrite an existing Grove library. `npm run grove:catalogue` writes `apps/web/public/catalogues/grove-v1.json`.

Classification facts are from the [GBIF Backbone Taxonomy](https://doi.org/10.15468/39omei), CC BY 4.0, dataset `d7dddbf4-2cf0-4f39-9b2a-bb099caae36c`.

## Contract

`solve` and `isUnique` check that the puzzle names a curated species. A witness for a species outside the curated pool never counts as the answer. Share text is `Encore Grove` plus rank squares, with no species name.
