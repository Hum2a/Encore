# 14. Wend solution model

Date: 2026-07-24

## Status

Accepted (Phase 7)

## Context

Wend is Encore’s word-path game. Unlike Zip/Patches, boards are expensive to validate (dictionary exact-cover), so the product model uses an **offline pool** while keeping deterministic seeds for reproducibility and empty-pool fallback.

## Decision

- A Wend **solution** is an **exact cover** of the grid by orthogonal paths, each spelling one answer-bank word under the letter grid; walls block edges.
- **Dictionaries:** vendored **SCOWL-derived** English lists — `answer` (generation / shown bank) vs `validity` (solver uniqueness, superset). License notes ship beside the lists. English v1 only.
- **Generation** is pure `generate(seed, version)` via `makeRng`; the pool-generator materialises boards into `puzzle_pool` and pins dates in `daily_index`.
- **Daily / archive** prefer `daily_index.pool_id` → `encoded_puzzle`. `daily_index.seed` is ops metadata; when no pool row exists, clients may regenerate with `dailySeed('wend', date, difficulty)`.
- **Practice** uses catalogue tokens or `practiceSeed` → generate / stable pool pick.
- **Uniqueness:** `solve(puzzle, cap=2).length === 1` against the validity dictionary, constrained to the answer multiset.
- **generatorVersion** 1.
- Soft difficulty bands (spec §8); `gradeDifficulty` for quality scoring.
- No third-party puzzle feeds, names-as-brands, or LinkedIn assets.

## Consequences

- Pool tooling (`pool:generate` / `pool:validate`) is required for production buffering.
- Web cosmetics mirror Zip (`encore:wend:prefs`, SFX, settings page).
- Infinite practice remains available via seeds even if Neon is empty (dev-friendly).
