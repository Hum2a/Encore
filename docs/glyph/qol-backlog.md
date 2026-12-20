# Glyph QoL backlog

Player-facing quality-of-life and letter-guess family work for Glyph (and
siblings). Not shipped to the site. Claim items here the same way as the
[agent forum](agent-forum.md): set status to `IN PROGRESS (<who>, <date>)`,
finish (code, tests, docs touch), mark `DONE`, and append a short log line.

## How to use

1. Read `CLAUDE.md` plus Glyph invariants in
   [ADR 0020](../decisions/0020-letter-guess-family.md) and
   [`encore-glyph-spec.md`](../../encore-glyph-spec.md). Deterministic
   `generate`, own SCOWL lists, Encore colours (not Wordle greens/yellows),
   no `*dle` product names. Classic Glyph `hint()` stays `null`.
2. Prefer one item (or a tight cluster of S-sized items) per session.
3. Keep diffs focused; match existing Glyph UI
   (`glyph-board.tsx`, `glyph-settings.tsx`, host adapter) and
   `@encore/game-glyph`.
4. Ask the product owner before: shared migrations, new public `gameId`s going
   live, scoring/streak rule changes, or generatorVersion bumps that rewrite
   shipped dailies.
5. When an item lands, add a What's new line only if players will notice it.
6. Work on the **current branch** only. Subagents do not commit; the manager
   commits per wave. Stage only claimed paths (other agents may be dirty).

Status: `DONE`, `IN PROGRESS (<who>, <date>)`, `TODO`, `WONT` (with reason).

Size: `S` (hours), `M` (about a day), `L` (multi-day / design needed).

## Suggested waves

| Wave                 | Item ids                        | Why                           |
| -------------------- | ------------------------------- | ----------------------------- |
| 1 Quick wins         | U04, U05, U01, U06, U09, S01    | High feel, low risk           |
| 2 Multi-board        | U02, U03, U08, D03              | Density, keyboard, chemistry  |
| 3 Learning + dailies | P01, U07, D01, D02              | Post-mortem, tutorial, themes |
| 4 Meta + drills      | M03, M02, M01, P02              | Home ladder, stats, passport  |
| 5 Shell + siblings   | M04, G01, G02 (+ D04 close-out) | Scaffold, Constraint          |

## Non-goals (do not file as QoL)

| Idea                                          | Why not                                        |
| --------------------------------------------- | ---------------------------------------------- |
| 9+ board presets                              | Octo is already a density cliff                |
| Cloning viral `*dle` mechanics under Glyph    | Own genre; ADR 0003 / 0020                     |
| Mid-run hard-mode toggle                      | Prefs apply on fresh puzzle / Reset only       |
| Undo of submitted rows                        | Finite lose + streak story                     |
| Server-secret answers                         | Same accepted inspectability as Kinship/Summit |
| Trademark greens/yellows / emoji-heavy chrome | Encore tokens + assistive patterns             |

---

## Board

### Board UX

| Id  | Item                                                       | Size | Status | Notes                                              |
| --- | ---------------------------------------------------------- | ---- | ------ | -------------------------------------------------- |
| U01 | Cold-board cue (fewest greens / most unknown)              | S    | DONE   | Multi-board only; `glyph-grid--cold`               |
| U02 | Keyboard conflict states when marks disagree across boards | M    | DONE   | `keyboardKeyStates` + `.glyph-key--conflict`       |
| U03 | Compact Hex/Octo layout (2xN / scroll-snap, density fix)   | M    | DONE   | `.glyph-boards--6/7/8` 2xN + scroll-snap           |
| U04 | Hard-mode draft ghost (required letters as faint slots)    | S    | DONE   | Faint correct-slot ghosts + unmet present cue      |
| U05 | Hard-mode reject coaching with specific letter/slot copy   | S    | DONE   | `glyph-copy.ts` + `findHardModeViolation`          |
| U06 | Live-region: board N solved / K remain                     | S    | DONE   | Existing `.glyph-live` polite region               |
| U07 | First-run Duo tutorial (one teach moment)                  | M    | DONE   | Pref dismiss `encore:glyph-duo-tutorial`           |
| U08 | Pin/focus one unsolved board on Hex+                       | M    | DONE   | Click/tap pin; prefs via `encore:glyph-pin-board`  |
| U09 | Result narrative: which board was the killer               | S    | DONE   | `glyphKillerNarrative` via `resultProps.narrative` |

### Share

| Id  | Item                           | Size | Status | Notes                                               |
| --- | ------------------------------ | ---- | ------ | --------------------------------------------------- |
| S01 | Solve-order line in share text | S    | DONE   | `share.ts` + adapter; loss lists solved boards only |

### Dailies / generation

| Id  | Item                                                                           | Size | Status | Notes                                                  |
| --- | ------------------------------------------------------------------------------ | ---- | ------ | ------------------------------------------------------ |
| D01 | Linked-answer daily mode (shared letter or staff-linked set)                   | M    | DONE   | Overrides + optional helper                            |
| D02 | Surface override `note` / light theme label in admin + optional player eyebrow | S    | DONE   | Piggyback `note` first                                 |
| D03 | Multi-board answer chemistry (prefer complementary letter coverage)            | M    | DONE   | `answer-chemistry.ts`; GENERATOR_VERSION 4             |
| D04 | Easy-band opener friendliness pass                                             | S    | DONE   | `orderEasyBandOpeners` after pick; GENERATOR_VERSION 5 |

### Practice / learning

| Id  | Item                                                                 | Size | Status | Notes                                                             |
| --- | -------------------------------------------------------------------- | ---- | ------ | ----------------------------------------------------------------- |
| P01 | Post-mortem: remaining candidates after loss (and optional practice) | M    | DONE   | `remainingCandidates` + VictorySheet details; no mid-run spoilers |
| P02 | Practice drills (greens-in-3, hard-only, keyboard-only)              | M    | DONE   | `drills.ts` + picker; practice `?drill=`; no streaks              |

### Meta / home

| Id  | Item                                                       | Size | Status | Notes                                                                        |
| --- | ---------------------------------------------------------- | ---- | ------ | ---------------------------------------------------------------------------- |
| M01 | Letter-guess family passport (Duo…Octo clears in a window) | M    | DONE   | Client LS `encore:glyph-passport` + IDB reconcile; `home-glyph-passport.tsx` |
| M02 | Guess-efficiency stats (guesses vs par per preset)         | M    | DONE   | `guess-efficiency.ts` par=`boardCount+3`; VictorySheet `efficiencyCaption`   |
| M03 | Home Wordle-tab ladder + today's recommended               | S    | DONE   | Ladder strip + cue; next uncleared or Duo                                    |
| M04 | Shared letter-guess chrome extraction for siblings         | L    | DONE   | `games/letter-guess/*`; GlyphBoard thin wrapper; `glyph-*` CSS               |

### Sibling games

| Id  | Item                                                       | Size | Status | Notes                                                                    |
| --- | ---------------------------------------------------------- | ---- | ------ | ------------------------------------------------------------------------ |
| G01 | Scaffold - seeded revealed letter(s), tighter guess budget | L    | DONE   | `glyph-scaffold`; beta + `catalog.glyph`; maxGuesses 5                   |
| G02 | Constraint - misses also reveal a true constraint          | L    | DONE   | Own `gameId` `glyph-constraint`; beta (`catalog.glyph`) until owner live |
| D04 | Easy-band opener friendliness pass                         | S    | DONE   | `orderEasyBandOpeners` after pick; GENERATOR_VERSION 5                   |

---

## Log

- 2026-10-16: G02 - Glyph Constraint (`glyph-constraint`): classic single board;
  seeded ordered true constraints unlock one per miss (`constraint.ts`); share
  is grid + score only (no remaining spoilers); encode `|C:id+…` suffix; host
  sibling adapter (`catalogue: false`); PLAYER_CATALOG beta via `catalog.glyph`.
  Reuses letter-guess chrome. Vitest: reveal + determinism (wave5-constraint).
- 2026-10-16: G01 - Glyph Scaffold (`glyph-scaffold`): seeded revealed
  correct letter(s) via `makeRng` (`pickRevealedSlots`; easy 2 / med+hard 1),
  `maxGuesses` 5, encode `|REV` suffix, submit enforces locks. Module in
  `@encore/game-glyph` (`createGlyphScaffoldModule`); board reuses letter-guess
  chrome + draft ghosts; host `GLYPH_SCAFFOLD_ADAPTER` (`catalogue: false`);
  PLAYER_CATALOG beta via `catalog.glyph`. Vitest: determinism, reveal, win/lose
  (wave5-scaffold).
- 2026-10-16: Docs close-out - `encore-glyph-spec.md` at generatorVersion 5
  (chemistry, easy openers, drills, Scaffold/Constraint beta siblings, QoL
  pointer); ADR 0020 addendum for siblings + chemistry/openers + QoL backlog
  pointer. What's new for the Glyph QoL season should be added at ship time
  (do not edit `whats-new.json` from this backlog alone) (wave5-close).
- 2026-10-16: D04 - easy-band opener friendliness: after `pickAnswers` (+ D03
  chemistry), stably order easy picks by ascending index in
  `answersForDifficulty('easy')`. Classic single-board secrets unchanged
  (reorder no-op). Multi-board easy board order vs v4 → GENERATOR_VERSION 5;
  catalogues via `npm run glyph:catalogue` (wave5-close).
- 2026-10-16: M04 - shared letter-guess chrome under
  `apps/web/src/games/letter-guess/` (keyboard, tile row, grid, boards,
  pin/input/effects hooks, class helpers). `GlyphBoard` is a thin wrapper;
  CSS class names stay `glyph-*` for zero visual/e2e regression. No new
  gameIds (G01/G02 next) (wave5-shell).
- 2026-10-16: P02 - practice drills (`greens-in-3`, `hard-only`,
  `keyboard-only`) via `configure` + play-state `drill`; entry from Glyph
  settings and catalogue (`?drill=` practice URLs); greens-in-3 caps guesses
  at 3; hard-only forces hard mode; keyboard-only hides board mark colours
  while playing. No new gameId / streaks (wave4-drill).
- 2026-10-16: M03 - Wordle-tab Glyph ladder (Glyph > Duo > ... > Octo) with
  today's recommended cue (`pickTodaysRecommended`: next uncleared daily, else
  Duo). `home-letter-ladder.tsx` + `glyph-ladder.ts`; registry ladder-order
  comment; e2e home tab asserts cue (wave4-home).
- 2026-10-16: M01/M02 - letter-guess family passport (UTC week Duo…Octo daily
  clears in `encore:glyph-passport`, strip above home ladder via
  `home-glyph-passport.tsx` + IDB reconcile) and guess-efficiency
  (`parGuesses` / `guessEfficiency` in `@encore/game-glyph`, caption on
  VictorySheet histogram block) (wave4-meta).
- 2026-10-16: D01/D02 - `pickLinkedAnswers` / `generateLinkedPuzzle` (opt-in
  practice `?linked=1`; classic `GameModule.generate` / dailySeed unchanged);
  staff overrides remain free-form. Override `note` returned on
  `GET /v1/puzzles/:game`, player `.glyph-theme-eyebrow`, admin Theme note
  column + clearer override form (wave3-daily).
- 2026-10-15: D03 - multi-board answer chemistry in `pickAnswers`
  (`answer-chemistry.ts`): after naive shuffle, if diversity is below threshold,
  swap later boards via further RNG; classic and high-diversity sets unchanged.
  GENERATOR_VERSION 3→4 (poor multi-board seeds rewrite); catalogues
  `glyph-*-v4.json` via `npm run glyph:catalogue` (wave2-chem).
- 2026-10-16: U07 - first-run Glyph Duo teach moment (`glyph-tutorial.tsx`): one
  dismissible encore-sheet explaining one guess marks both boards; persist via
  `encore:glyph-duo-tutorial` in `game-prefs.ts`; also dismisses on first guess;
  wired from `glyph-board.tsx` when `gameId` is `glyph-duo` (wave3-tut).
- 2026-10-16: P01 - post-mortem remaining candidates (`remainingCandidates` in
  `@encore/game-glyph`): filters `VALIDITY_WORDS` against each board's marks;
  empty while `playing`; always on loss; practice wins via `afterWin`. Victory
  sheet expandable "Still possible" list capped at 30 + count (wave3-post).
- 2026-10-15 (manager, Wave 2): U02/U03/U08/D03 - keyboard conflicts, Hex/Octo
  density + pin, multi-board answer chemistry (`answer-chemistry.ts`) with
  GENERATOR_VERSION 4 (naive path preserved when diversity is high).
- 2026-10-15: U02/U03/U08 - keyboard conflict aggregation (`keyboardKeyStates` +
  `.glyph-key--conflict`), Hex/Octo 2xN scroll-snap density
  (`.glyph-boards--6/7/8`), and Hex+ pin focus (`.glyph-grid--pinned`, local
  pref `encore:glyph-pin-board`; guesses still hit all unsolved) (wave2-board).
- 2026-10-15: U04/U05 - hard-mode draft ghosts (correct-slot faint tiles + unmet
  present cue) and specific reject coaching via `findHardModeViolation` /
  `glyphHardModeCoach` (wave1-hard).
- 2026-10-15: U01/U06/U09 - cold-board cue (`coldBoardIndex` + `.glyph-grid--cold`),
  multi-board live-region announcements, killer narrative on result sheet
  (`glyphKillerNarrative` → `resultProps.narrative`). Helpers in
  `packages/game-glyph/src/board-qol.ts`.
- 2026-10-15: S01 - share text appends `solved N-…` (1-based board order) for
  multi-board Glyph; classic unchanged; loss lists only boards solved before
  the loss (`glyphSolveOrder` / `glyphSolveOrderLine`).
- 2026-10-15: Backlog created from the Glyph QoL season plan (board UX, share,
  dailies, practice, meta, siblings). Linked from `docs/index.md` and
  `docs/glyph/agent-forum.md`.
