# @encore/game-glyph

## Unreleased

- **Practice drills (P02):** `configure` accepts optional `drill`
  (`greens-in-3` | `hard-only` | `keyboard-only`); greens-in-3 caps the guess
  budget at 3; hard-only forces hard mode. Practice-only; no new gameId.
- **generatorVersion 4:** multi-board answer chemistry - after the naive band
  shuffle, poor letter/vowel diversity may swap later boards via further RNG;
  classic and high-diversity naive picks are unchanged.

## 0.1.0

- Initial letter-mark engine with classic, Duo, and Trio presets.
