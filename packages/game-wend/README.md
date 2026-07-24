# @encore/game-wend

Word-path exact-cover puzzle (Encore Wend). See [`encore-wend-spec.md`](../../encore-wend-spec.md) and [ADR 0007](../../docs/decisions/0007-wend-solution-model.md).

- **generatorVersion:** 1
- Soft bands: easy 4×4 · medium 5×5 · hard 6×6
- Dictionaries: SCOWL-derived answer vs validity lists under `src/dictionary/`
- Pool: offline `pool:generate`; `generate(seed)` remains pure for practice/fallback
