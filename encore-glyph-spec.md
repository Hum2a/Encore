# Encore - Glyph Game Specification

> Implements the `GameModule` contract. **Own genre / own puzzles** - public-domain letter marking (Mastermind-style); no third-party names, lists, colours, or puzzle feeds. See [ADR 0003](docs/decisions/0003-own-generated-vs-mirror.md) and [ADR 0020](docs/decisions/0020-letter-guess-family.md).
> **generatorVersion:** 5 · **Status:** live

---

## 1. What Glyph is

The player types **5-letter** English words. Each guess is marked against one or more hidden answer words:

- **correct** - letter in the right place
- **present** - letter in the word, wrong place
- **absent** - letter not remaining in the word

One typed word is applied to every **unsolved** board. Solved boards lock. The player wins when every board is solved, and loses when the last row is used with any board still open.

`hint()` is always `null`. This family has no engine hint.

---

## 2. Presets

One package (`@encore/game-glyph`), eight catalog `gameId`s. Formula: `maxGuesses = 5 + boardCount` with `wordLength = 5`.

| Preset  | `gameId`      | Display     | Boards | Guesses |
| ------- | ------------- | ----------- | ------ | ------- |
| classic | `glyph`       | Glyph       | 1      | 6       |
| duo     | `glyph-duo`   | Glyph Duo   | 2      | 7       |
| trio    | `glyph-trio`  | Glyph Trio  | 3      | 8       |
| quad    | `glyph-quad`  | Glyph Quad  | 4      | 9       |
| quint   | `glyph-quint` | Glyph Quint | 5      | 10      |
| hex     | `glyph-hex`   | Glyph Hex   | 6      | 11      |
| sept    | `glyph-sept`  | Glyph Sept  | 7      | 12      |
| octo    | `glyph-octo`  | Glyph Octo  | 8      | 13      |

Each id has its own daily seed, streak, catalogue, leaderboard, and play-state key.

---

## 3. Types (`packages/game-glyph`)

```ts
export type GlyphMark = 'correct' | 'present' | 'absent';

export interface GlyphPuzzle {
  version: number;
  wordLength: number;
  boardCount: number;
  maxGuesses: number;
  answers: readonly string[]; // uppercase, length === boardCount
  guessListVersion: number;
}

export interface GlyphSolution {
  words: readonly string[];
}

export type GlyphMove =
  | { type: 'configure'; hardMode: boolean } // only before first submit
  | { type: 'type'; letter: string }
  | { type: 'backspace' }
  | { type: 'submit' }
  | { type: 'reset' };

export interface GlyphPlayState {
  puzzle: GlyphPuzzle;
  hardMode: boolean;
  draft: string;
  guesses: readonly string[];
  boards: readonly { marks: readonly GlyphMark[][]; solved: boolean }[];
  status: 'playing' | 'won' | 'lost';
}
```

Draft lives in the engine so physical keys, on-screen keys, and tests share one path.

---

## 4. Generation

`generate({ seed, difficulty })` is pure via `makeRng(seed)`. No `Math.random` / `Date.now`.

1. Split the 5-letter **answer** list into easy / medium / hard rarity bands (Norvig frequency order).
2. Draw `boardCount` distinct answers from the requested band (Fisher-Yates shuffle).
3. **Chemistry (v4+):** for multi-board, if letter/vowel diversity of the naive set is below threshold, later boards may be swapped via further RNG. Classic and already-diverse sets consume no extra draws.
4. **Easy opener order (v5 / QoL D04):** for `difficulty === 'easy'`, stably reorder the picked set by ascending index in the easy band (more-common words first). Classic single-board is a no-op (same secret as the shuffle slice). Medium/hard board order is unchanged by this step.
5. Uniqueness is by construction: `solve` returns those answers; `isUnique` is always true. No `makeUnique` loop.

`gradeDifficulty` maps the first-answer band to a score. Trace is trivial (`forcedSteps: 1`).

Changing lists, mark rules, chemistry, or easy board order requires a new `generatorVersion`.

---

## 5. Dictionaries (IP-critical)

Vendored lists in `packages/game-glyph/src/dictionary/` (built by `npm run glyph:words`, not imported at runtime):

- **dictionary** - 5-letter A-Z union of wordlist-english `english` + `american` + `british` sizes 10-70, Norvig-frequency order
- **secrets** - the same list minus a small denylist (slurs / offensive). Easy / medium / hard are 40 / 35 / 25 slices of that order
- `LICENSE.txt` - SCOWL + Norvig attribution

Never use proprietary or scraped puzzle feeds. Tests require unique `A-Z` length-5 words, `answers ⊆ validity`, and a hard band of at least 8 answers.

Staff can preview every catalog daily on `/admin/dailies` (UTC calendar). Glyph overrides still live in `glyph_daily_overrides` and apply via `GET /v1/puzzles/:game`; 404 falls back to client `generate` from `dailySeed`. In-progress saves for that UTC date and difficulty are never replaced.

---

## 6. Play rules

On `submit`:

1. Reject if `draft.length !== wordLength` (`short`) - does not consume a row
2. Reject if not in the validity set (`unknown`)
3. Reject if hard mode and the draft misses a revealed green or present (`hard`)
4. Apply the same guess to every **unsolved** board; lock solved boards
5. Win when every board is solved
6. Lose when `guesses.length === maxGuesses` and any board is unsolved

Marking is two-pass: lock **correct** first, then assign **present** from remaining letter counts.

Hard mode: later guesses must reuse every revealed correct letter in place and include every revealed present letter.

`undo` in the host maps to `backspace` (draft only). Submitted rows are final. `{ type: 'reset' }` is allowed (Encore practice / daily convention).

Engine contract: `MoveResult.failed` and optional `GameModule.isFailed`. Existing grid games omit both.

---

## 7. Catalogue

```bash
npm run glyph:catalogue
```

Default band sizes: 80 easy, 80 medium, 40 hard per preset. Tokens: `{game}-cat-v{generatorVersion}-{difficulty}-{index}`.

---

## 8. Stats and streaks

- Played = `completed + failed` (exclude abandoned `started`)
- Daily lose resets `current_streak` to 0 (max unchanged)
- Optional `guessHistogram` from completed `plays.moves`
- Archive: failed dailies are played but not cleared (`completed: false`)
- Leaderboards stay time-based in v1

---

## 9. Settings and play chrome

Glyph through Octo share the Stitch settings layout (preview, presets, colors, play, effects, sound, accessibility). Prefs stay per `gameId` (`encore:{gameId}:prefs`).

Tile colors default to Encore tokens (`--encore-success`, `--encore-glyph-present`, `#3d4454`) and can be customized. Presets remap those fills plus panel/board colors. High-contrast mode also turns on assistive hatch/bar patterns.

Rejected submits stay visible next to the grid:

- `short` - Need N letters
- `unknown` - Not in word list
- `hard` - Hard mode: reuse revealed letters

Hard mode applies on a fresh puzzle or Reset, not mid-game remount. The play shell shows a guess counter and a Hard mode badge when the rule is on.

---

## 10. Practice drills

Practice-only `configure.drill` values (no new `gameId`, no streaks):

| Id              | Effect                                 |
| --------------- | -------------------------------------- |
| `greens-in-3`   | Caps guess budget at 3                 |
| `hard-only`     | Forces hard mode                       |
| `keyboard-only` | Hides board mark colours while playing |

Entry from Glyph settings and catalogue practice URLs (`?drill=`). Cleared or locked after the first guess per play rules.

---

## 11. Siblings (beta)

Letter-guess siblings share Glyph chrome (`apps/web/src/games/letter-guess/*`) and own catalog `gameId`s when live:

| Working name   | Intent                                          | Status                        |
| -------------- | ----------------------------------------------- | ----------------------------- |
| **Scaffold**   | Seeded revealed letter(s), tighter guess budget | Beta until product-owner live |
| **Constraint** | Misses also reveal a true constraint            | Beta until product-owner live |

Titles, seeds, streaks, and catalogues stay separate from Glyph Duo…Octo. See [ADR 0020](docs/decisions/0020-letter-guess-family.md) addendum and [QoL backlog](docs/glyph/qol-backlog.md) G01/G02.

---

## 12. QoL season (pointer)

Player-facing board, share, daily, practice, and meta work for the letter-guess family is tracked in [`docs/glyph/qol-backlog.md`](docs/glyph/qol-backlog.md) (cold board, keyboard conflicts, Hex/Octo density, pin, hard-mode coaching, chemistry, easy openers, drills, passport, ladder, shared chrome, siblings). Ship What's new at release time - not from backlog edits alone.
