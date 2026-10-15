# 20. Letter-guess family (Glyph)

Date: 2026-09-18

## Status

Accepted

## Context

Encore shipped grid-logic titles (Stitch, Quilt, Weave, Lattice). A letter-mark daily is a different genre: finite rows, a real lose state, and simultaneous multi-board variants. We needed an ownable name, own lists, and own colours, while keeping one `GameModule` factory so Duo / Trio (and later board counts) stay cheap.

Third-party puzzle product names, official word lists, and trademarked greens/yellows are out of bounds ([ADR 0003](0003-own-generated-vs-mirror.md)).

## Decision

- **Family split on the home page:** player catalog entries carry `family: 'letter-guess' | 'grid-logic'`. Home renders **Letter guess** then **Grid logic**. Hero eyebrow is **Daily puzzles**.
- **Glyph naming:** eight catalog ids, `maxGuesses = 5 + boardCount` (classic 6 through Octo 13). No `*dle` product names in UI, emails, meta, comments, or specs. Home family ledes may say **Like Wordle** / **Like LinkedIn puzzles** for orientation only - not as game titles, and without third-party logos, colours, or official lists.
- **One package, eight modules:** `@encore/game-glyph` exports `createGlyphModule` plus eight `GameModule` instances. Separate ids so daily seed, streak, catalogue, and play-state stay independent.
- **Engine fail path:** `MoveResult.failed` and optional `GameModule.isFailed`. Grid games stay unchanged. Daily fail resets `current_streak` to 0.
- **Dictionaries and colours:** vendored SCOWL (wordlist-english) + Norvig frequency ranks, frozen at `generatorVersion` 3. Secrets are the full 5-letter dictionary minus a denylist. UI uses `--encore-success` and `--encore-glyph-present`, not third-party greens/yellows. Share grids may use the common Unicode square convention.
- **Launch gate:** one beta flag `catalog.glyph` unlocks all eight variants (same pattern as `catalog.lattice`).
- **Staff dailies:** `glyph_daily_overrides` plus `/admin/glyph`. Players fetch `GET /v1/puzzles/:game` for an override encoded puzzle; 404 falls back to client `generate`. In-progress saves are never replaced.

## Consequences

- Adding a later board-count preset is one row in `GLYPH_PRESETS`, one catalog entry, one `registerGame`, and a catalogue generate.
- Stats treat `played` as completed + failed and may include a guess histogram.
- Host input for this family is chrome keys + `window` keydown, not `usePointerInput` and not the OS software keyboard.

## Addendum (2026-09-19)

Product-owner exception to ADR 0003: analog category copy is allowed on the home family ledes (`Like Wordle`, `Like LinkedIn puzzles`). Titles stay Glyph / Glyph Duo / ... / Glyph Octo. No third-party logos, colours, official lists, or renaming our games.

## Addendum (2026-10-16) - siblings, chemistry, QoL season

- **Siblings:** Scaffold (seeded revealed letters, tighter budget) and Constraint (misses reveal a true constraint) are planned letter-guess siblings with their own `gameId`s. They reuse shared chrome under `apps/web/src/games/letter-guess/` and stay **beta** until the product owner takes them live. Classic Glyph presets remain the public ladder.
- **Generator chemistry / openers:** `generatorVersion` 4 added multi-board answer chemistry (complementary letter coverage after the naive shuffle). Version 5 adds easy-band opener friendliness: after pick (+ chemistry), easy multi-board answers are stably ordered by ascending index in `answersForDifficulty('easy')`. Classic single-board secrets are unchanged (reorder no-op). Medium/hard pick order is not reordered by D04.
- **QoL season:** board UX, share, dailies, drills, meta, and sibling work for this family is tracked in [`docs/glyph/qol-backlog.md`](../glyph/qol-backlog.md). Spec surface: [`encore-glyph-spec.md`](../../encore-glyph-spec.md).
