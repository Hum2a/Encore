# 20. Letter-guess family (Glyph)

Date: 2026-09-18

## Status

Accepted

## Context

Encore shipped grid-logic titles (Stitch, Quilt, Weave, Lattice). A letter-mark daily is a different genre: finite rows, a real lose state, and simultaneous multi-board variants. We needed an ownable name, own lists, and own colours, while keeping one `GameModule` factory so Duo / Trio (and later board counts) stay cheap.

Third-party puzzle product names, official word lists, and trademarked greens/yellows are out of bounds ([ADR 0003](0003-own-generated-vs-mirror.md)).

## Decision

- **Family split on the home page:** player catalog entries carry `family: 'letter-guess' | 'grid-logic'`. Home renders **Letter guess** then **Grid logic**. Hero eyebrow is **Daily puzzles**.
- **Glyph naming:** classic `glyph` (5 letters, 1 board, 6 guesses), `glyph-duo` (2 boards, 7), `glyph-trio` (3 boards, 8). Formula `maxGuesses = wordLength + boardCount`. No `*dle` product names in UI, emails, meta, comments, or specs.
- **One package, three modules:** `@encore/game-glyph` exports `createGlyphModule` plus three `GameModule` instances. Separate ids so daily seed, streak, catalogue, and play-state stay independent.
- **Engine fail path:** `MoveResult.failed` and optional `GameModule.isFailed`. Grid games stay unchanged. Daily fail resets `current_streak` to 0.
- **Dictionaries and colours:** SCOWL-derived answer / validity lists with attribution. UI uses `--encore-success` and `--encore-glyph-present`, not third-party greens/yellows. Share grids may use the common Unicode square convention.
- **Launch gate:** one beta flag `catalog.glyph` unlocks all three variants (same pattern as `catalog.lattice`).

## Consequences

- Adding a later board-count preset is one row in `GLYPH_PRESETS`, one catalog entry, one `registerGame`, and a catalogue generate.
- Stats treat `played` as completed + failed and may include a guess histogram.
- Host input for this family is chrome keys + `window` keydown, not `usePointerInput` and not the OS software keyboard.
