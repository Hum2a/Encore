# @encore/game-weave

Word-path exact-cover puzzle (Encore Weave). See [`encore-weave-spec.md`](../../encore-weave-spec.md) and [ADR 0014](../../docs/decisions/0014-wend-solution-model.md).

- **generatorVersion:** 1
- Soft bands: easy 4×4 · medium 5×5 · hard 6×6
- Dictionaries: SCOWL-derived answer vs validity lists under `src/dictionary/`
- Pool: offline `pool:generate`; `generate(seed)` remains pure for practice/fallback
- Catalogue: `npm run weave:catalogue` → `apps/web/public/catalogues/weave-v1.json` (smaller curated set ~100 for launch; grow toward ~1000 later or pin dailies via pool)
