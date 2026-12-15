# Encore day backlog

Theory board for the whole product, written 2026-10-16. This is a menu, not a
commitment to ship. Finished work stays in the [Summit QoL backlog](summit/qol-backlog.md)
and the [Glyph QoL backlog](glyph/qol-backlog.md). Do not re-file those DONE
rows here.

**240 items.** Each row is one claimable unit.

## How to use

1. Read `AGENTS.md` before coding. Determinism, uniqueness, append-only Summit
   journals, RLS, and own-IP rules still apply.
2. `Lane` says who can take it in parallel without colliding:
   - `web` player shell and shared chrome
   - `grid` Stitch, Quilt, Weave, Lattice, Polar, Crest, Rung, Needle
   - `letter` Glyph family
   - `kin` Kinship
   - `atlas` Atlas
   - `summit` Summit UI
   - `account` auth, account, premium
   - `admin` staff UI
   - `spec` write a short design note only; do not ship the feature
3. `Risk`:
   - `ui` client polish. No seed, score, streak, schema, or public `gameId` change.
   - `ask` stop and check with the product owner before code (generator version,
     scoring, billing, migrations, new live game, music licensing).
   - `spec` design note in this file's log or a sibling doc. No runtime change.
4. Size: `S` a few hours, `M` about a day, `L` more than a day.
5. Copy uses ASCII hyphens only. No em dash, en dash, or emoji chrome.
6. New logic needs a Vitest (or an existing e2e) in the same change.
7. Do not bump `generatorVersion`, rewrite catalogues, or edit `whats-new.json`
   unless the owner asked for that item.

## Do not build

| Idea                                                             | Why                                       |
| ---------------------------------------------------------------- | ----------------------------------------- |
| Official Summit undo, restart, or reroll                         | Append-only journal                       |
| Reveal the foe's full sets on an official Summit attempt         | Turns the daily into a solved puzzle      |
| Auto-play or solver button on a live daily                       | Removes the product                       |
| `Math.random` or `Date.now` inside generate                      | Breaks fair day                           |
| Mid-puzzle hard-mode or rule toggle that rewrites the board      | Prefs apply on a fresh puzzle             |
| Wordle greens and yellows, `*dle` names, or copied puzzle brands | ADR 0003 / 0020                           |
| Cloning another battle game's pools, copy, or UI                 | Summit IP exception is names and art only |
| Public self-serve role or beta grants                            | Ops and staff only                        |
| Tailwind utilities inside `packages/ui-kit`                      | They do not ship                          |

---

## Shell and home (`web`)

| Id   | Item                                                                                            | Size | Risk |
| ---- | ----------------------------------------------------------------------------------------------- | ---- | ---- |
| SH01 | Home: "continue" strip for the single most recent unfinished board, any family                  | S    | ui   |
| SH02 | Home: per-card daily state glyph (clear, open, loss) for grid games, matching Summit cards      | S    | ui   |
| SH03 | Home: remember scroll position inside the active category tab                                   | S    | ui   |
| SH04 | Home: keyboard shortcut `g` then a family initial jumps tabs (with a cheat-sheet in the footer) | S    | ui   |
| SH05 | Home: empty-streak first visit replaces the analog line with one sentence of how to start       | S    | ui   |
| SH06 | Shell: persistent "today left" countdown to 00:00 UTC, collapsible, prefers reduced motion      | S    | ui   |
| SH07 | Shell: command palette (`/`) to jump to a game, archive, account, or what's new                 | M    | ui   |
| SH08 | Shell: recently played list (last 5) in the header menu                                         | S    | ui   |
| SH09 | Footer: compact "all dailies today" checklist that links into each live game                    | M    | ui   |
| SH10 | What's new: filter chips (Summit, Glyph, grids) and a "since I last visited" marker             | S    | ui   |
| SH11 | What's new: deep link to the game route named in an entry                                       | S    | ui   |
| SH12 | 404 and unknown game id: suggest the three closest catalog names                                | S    | ui   |
| SH13 | Offline banner: which boards are still playable from IndexedDB                                  | S    | ui   |
| SH14 | Reduced-data mode: skip confetti, sprite prefetch, and non-essential images                     | S    | ui   |
| SH15 | Print stylesheet for result sheets and share text                                               | S    | ui   |
| SH16 | Focus restore when closing a sheet back to the control that opened it                           | S    | ui   |
| SH17 | Skip-to-board link on every play route                                                          | S    | ui   |
| SH18 | Consistent page title pattern: `Encore - {Game} - {Daily or Practice}`                          | S    | ui   |
| SH19 | Open Graph image per family (static, no third-party marks)                                      | M    | ui   |
| SH20 | Home category indicator animates width without layout jump on first paint                       | S    | ui   |
| SH21 | "Coming back tomorrow" toast after a daily clear, once per UTC day                              | S    | ui   |
| SH22 | Shell search that filters the catalog by display name                                           | S    | ui   |
| SH23 | Respect `prefers-contrast: more` with a token override on the shell                             | M    | ui   |
| SH24 | Landmark nav labels so category tabs are not announced as the only navigation                   | S    | ui   |

## Archive, streaks, share (`web`)

| Id   | Item                                                                             | Size | Risk |
| ---- | -------------------------------------------------------------------------------- | ---- | ---- |
| PL01 | Archive calendar: colour by clear / loss / missed, shared legend                 | S    | ui   |
| PL02 | Archive: jump to previous miss and next miss                                     | S    | ui   |
| PL03 | Archive: month summary (clears, best, current streak) above the grid             | S    | ui   |
| PL04 | Streak: explain freeze vs break in one line when a day was missed                | S    | ui   |
| PL05 | Result sheet: "copy spoiler-free" vs "copy with path" as two explicit actions    | S    | ui   |
| PL06 | Share text: optional local time note that does not change the UTC day id         | S    | ui   |
| PL07 | Practice: show seed token in the corner with a copy button                       | S    | ui   |
| PL08 | Practice: "new board" confirms if the current one is unfinished                  | S    | ui   |
| PL09 | Undo stack depth shown as a count, not only a disabled button                    | S    | ui   |
| PL10 | Hint spend: confirm once, then remember "don't ask" per game                     | S    | ui   |
| PL11 | Timer: optional, off by default, pause when the tab is hidden                    | S    | ui   |
| PL12 | Personal bests panel on the result sheet (guesses, time, hints) from local stats | M    | ui   |
| PL13 | Cross-game "today" page: one column per family, status only                      | M    | ui   |
| PL14 | Catalogue cards: last played relative day ("yesterday")                          | S    | ui   |
| PL15 | Catalogue: sort by unsolved, newest, difficulty                                  | S    | ui   |
| PL16 | Catalogue endless: show remaining free generates before the premium gate         | S    | ui   |
| PL17 | Difficulty pills remember the last choice per game                               | S    | ui   |
| PL18 | Keyboard help sheet (`?`) listing the keys for the current board                 | S    | ui   |
| PL19 | Mistap undo: 2s toast "Undo that?" after a pointer commit on grid games          | M    | ui   |
| PL20 | Haptic tick on solve and on invalid move, behind the existing haptics pref       | S    | ui   |
| PL21 | Sound: one soft UI click for sheet open, separate from game SFX                  | S    | ui   |
| PL22 | Victory sheet stats use the same 2x2 tile layout on every game                   | M    | ui   |
| PL23 | Loss sheet always offers Practice and Archive, in that order                     | S    | ui   |
| PL24 | Guest banner: one line that progress stays on this browser until sign-in         | S    | ui   |

## Stitch (`grid`)

| Id   | Item                                                                            | Size | Risk |
| ---- | ------------------------------------------------------------------------------- | ---- | ---- |
| ST01 | Ghost of the last legal segment while the pointer is down                       | S    | ui   |
| ST02 | Number badges stay readable when the path crosses them (halo)                   | S    | ui   |
| ST03 | "Next number" callout in the status row                                         | S    | ui   |
| ST04 | Double-tap a numbered cell to jump the cursor there if the path allows          | M    | ui   |
| ST05 | Colour the path by segment index so loops are easier to see                     | S    | ui   |
| ST06 | Optional high-contrast path (ink on surface, no hue dependency)                 | S    | ui   |
| ST07 | Pinch-zoom the board on small phones without stealing the draw gesture          | M    | ui   |
| ST08 | Practice: "show one forced cell" assist that spends a hint                      | M    | ask  |
| ST09 | Result: path length and cell count in the share text                            | S    | ui   |
| ST10 | Archive thumbnail is a tiny path, not a blank tile                              | M    | ui   |
| ST11 | First-run: three-step coach (start, through a number, fill) dismissible         | M    | ui   |
| ST12 | Error shake only on the illegal cell, not the whole board                       | S    | ui   |
| ST13 | Keyboard: arrows extend, Backspace retracts, Enter commits when unique          | M    | ui   |
| ST14 | Settings: path thickness small / medium / large                                 | S    | ui   |
| ST15 | Reduced motion: no draw-on animation, instant path                              | S    | ui   |
| ST16 | Spec: larger stitched regions as a future difficulty, no generator change today | S    | spec |

## Quilt (`grid`)

| Id   | Item                                                         | Size | Risk |
| ---- | ------------------------------------------------------------ | ---- | ---- |
| QU01 | Live rectangle preview while dragging, with area vs clue     | S    | ui   |
| QU02 | Clue chips dim when their rectangle is placed                | S    | ui   |
| QU03 | Conflict outline (shared cell) in a pattern, not only red    | S    | ui   |
| QU04 | Tap a placed rectangle to select, second tap to clear        | S    | ui   |
| QU05 | Undo one rectangle, separate from full reset                 | S    | ui   |
| QU06 | Keyboard: pick a clue, then arrow the anchor, Enter to stamp | M    | ui   |
| QU07 | "Too big / too small" copy names the clue number             | S    | ui   |
| QU08 | Optional shade-by-clue so adjacent rectangles separate       | S    | ui   |
| QU09 | First-run coach: one rectangle, then the overlap rule        | S    | ui   |
| QU10 | Share: grid of block sizes, no solution coordinates          | S    | ui   |
| QU11 | Mobile: clue tray sticks above the thumb zone                | S    | ui   |
| QU12 | Spec: non-rectangular polyomino cousin, own name, later      | S    | spec |

## Weave (`grid`)

| Id   | Item                                                                     | Size | Risk |
| ---- | ------------------------------------------------------------------------ | ---- | ---- |
| WE01 | Word list checks off as each word is found, with letter count            | S    | ui   |
| WE02 | Current path spells a live string above the board                        | S    | ui   |
| WE03 | Invalid word flash names why (not in list, reused cell, wrong length)    | S    | ui   |
| WE04 | Found paths use distinct but token-safe tints                            | S    | ui   |
| WE05 | Tap a found word in the list to highlight its path                       | S    | ui   |
| WE06 | Hint: reveal the next letter of one unfinished word                      | M    | ask  |
| WE07 | Keyboard path entry for the focused word                                 | M    | ui   |
| WE08 | Practice word list can be filtered by length                             | S    | ui   |
| WE09 | Result: words found / total and longest word                             | S    | ui   |
| WE10 | First-run: trace one short word, then explain full cover                 | S    | ui   |
| WE11 | Don't steal scroll when a drag starts on the board                       | S    | ui   |
| WE12 | Spec: a phrase-theme daily label that does not change the word list hash | S    | spec |

## Lattice, Polar, Crest, Rung, Needle (`grid`)

| Id   | Item                                                                              | Size | Risk |
| ---- | --------------------------------------------------------------------------------- | ---- | ---- |
| GP01 | Lattice: pencil marks in a cell, cleared when a digit is committed                | M    | ui   |
| GP02 | Lattice: highlight row, column, and box of the focused cell                       | S    | ui   |
| GP03 | Lattice: same-digit highlight across the grid                                     | S    | ui   |
| GP04 | Lattice: keypad with remaining counts per digit                                   | S    | ui   |
| GP05 | Lattice: error if a digit repeats, before submit                                  | S    | ui   |
| GP06 | Polar: running row and column balance counts                                      | S    | ui   |
| GP07 | Polar: flag a cell as "cannot be" without painting it                             | S    | ui   |
| GP08 | Polar: three-in-a-row warning as soon as the third cell is painted                | S    | ui   |
| GP09 | Crest: attacked lines ghost when a mark is placed                                 | S    | ui   |
| GP10 | Crest: given marks visually distinct from player marks                            | S    | ui   |
| GP11 | Rung: show the changing letter between steps                                      | S    | ui   |
| GP12 | Rung: reject a step that changes more than one letter, with the two letters named | S    | ui   |
| GP13 | Rung: dictionary miss vs wrong-distance miss use different copy                   | S    | ui   |
| GP14 | Needle: strikethrough categories the player has ruled out                         | S    | ui   |
| GP15 | Needle: member chips wrap cleanly on a 320px width                                | S    | ui   |
| GP16 | All four beta games: a one-screen rules card before the first move                | M    | ui   |
| GP17 | Beta lock screen: explain the flag in plain language, no staff jargon             | S    | ui   |
| GP18 | Shared grid chrome: same undo, reset, and help placement as Stitch                | M    | ui   |
| GP19 | Spec: public launch checklist per beta game (copy, catalogue, flag flip)          | S    | spec |
| GP20 | Spec: a fifth grid (loop / slither style) under an original name                  | S    | spec |

## Glyph family (`letter`)

The previous Glyph board is done. These are the next layer.

| Id   | Item                                                                                | Size | Risk |
| ---- | ----------------------------------------------------------------------------------- | ---- | ---- |
| GL01 | Classic: optional letter-frequency hint after a loss only                           | S    | ui   |
| GL02 | Keyboard: repeat-letter keys show a double-pip when the word can contain two        | S    | ui   |
| GL03 | Animation: tile flip duration follows the reduced-motion and speed prefs            | S    | ui   |
| GL04 | Duo: "this guess helped board A more than B" one-liner after submit                 | S    | ui   |
| GL05 | Hex and up: jump to next unsolved board with `]` and previous with `[`              | S    | ui   |
| GL06 | Pin: pinned board stays in view when the keyboard opens on iOS                      | M    | ui   |
| GL07 | Hard mode: settings preview of the ghost tiles before a run starts                  | S    | ui   |
| GL08 | Scaffold: revealed letters readable in the share grid as fixed marks                | S    | ui   |
| GL09 | Constraint: a plain-language chip for the latest constraint, dismissible            | S    | ui   |
| GL10 | Constraint: glossary of constraint types on the rules card                          | S    | ui   |
| GL11 | Drills: show personal best guesses per drill id                                     | S    | ui   |
| GL12 | Passport: streak of weeks the ladder was finished, local only                       | S    | ui   |
| GL13 | Home ladder: grey out a rung until the previous daily is cleared, optional pref     | S    | ui   |
| GL14 | Share: board count and guess count on one line for multi-board                      | S    | ui   |
| GL15 | Practice: "same letters, new shuffle" only when it does not change the daily        | M    | ask  |
| GL16 | Admin note already exists; player eyebrow should truncate with a title tooltip      | S    | ui   |
| GL17 | Spec: a 4-letter sibling with its own list, not a Wordle clone name                 | S    | spec |
| GL18 | Spec: audio mark (correct / present / absent) for screen-reader users who want ears | S    | spec |

## Kinship (`kin`)

| Id   | Item                                                                              | Size | Risk |
| ---- | --------------------------------------------------------------------------------- | ---- | ---- |
| KN01 | Search the species list by common name with a typeahead                           | S    | ui   |
| KN02 | Recent guesses pinned above the search field                                      | S    | ui   |
| KN03 | Tree: zoom to the shared branch after each guess                                  | S    | ui   |
| KN04 | Tree: collapse distant clades so the shared path stays on screen                  | M    | ui   |
| KN05 | Distance copy: "same order" / "same class" in the existing rank language          | S    | ui   |
| KN06 | Wrong-branch shake on the guessed node only                                       | S    | ui   |
| KN07 | Give up reveals the species and the shortest missed branch                        | S    | ui   |
| KN08 | Share: rank ladder of guesses, no species name on a win spoiler toggle            | S    | ui   |
| KN09 | Practice: filter by class (mammal, bird, ...)                                     | M    | ui   |
| KN10 | Daily: "played this group recently" softness, display only                        | S    | ui   |
| KN11 | First-run: one guess, then explain the revealed rank                              | S    | ui   |
| KN12 | Mobile: tree and list as tabs instead of a crushed split                          | M    | ui   |
| KN13 | High contrast: rank colours plus a letter badge (K, P, C, O, F, G, S)             | S    | ui   |
| KN14 | Result: guesses used vs a local par for that difficulty                           | S    | ui   |
| KN15 | Wiki panel: open the guessed species blurb without leaving the board              | S    | ui   |
| KN16 | Settings: common names vs scientific names                                        | S    | ui   |
| KN17 | Grove: plant sibling, own tree and own name, curated answers plus Plantae library | S    | done |
| KN18 | Spec: "closest living relative" post-loss card                                    | S    | spec |

## Atlas (`atlas`)

| Id   | Item                                                                  | Size | Risk |
| ---- | --------------------------------------------------------------------- | ---- | ---- |
| AT01 | Guess search with continent filter chips                              | S    | ui   |
| AT02 | Heat scale legend that states hotter means closer                     | S    | ui   |
| AT03 | After a guess, pan the map to the guessed country                     | S    | ui   |
| AT04 | Optional distance band in words (neighbouring, same region, far)      | S    | ui   |
| AT05 | Capital and flag stay off the daily; practice can show a capital hint | M    | ask  |
| AT06 | Share: a compass rose of guess bearings, no country name until toggle | S    | ui   |
| AT07 | Give up: outline the answer, then list the closest miss               | S    | ui   |
| AT08 | Mobile: list under the map, map height capped so the keyboard fits    | M    | ui   |
| AT09 | Keyboard: arrow the suggestion list, Enter guesses                    | S    | ui   |
| AT10 | First-run: one nearby guess and one far guess as the lesson           | S    | ui   |
| AT11 | Reduced motion: heat updates without a sweep animation                | S    | ui   |
| AT12 | Colourblind: heat as labelled steps (1-5) plus hue                    | S    | ui   |
| AT13 | Practice: "exclude countries I have already solved this week"         | S    | ui   |
| AT14 | Result: guesses and closest miss distance                             | S    | ui   |
| AT15 | Spec: a cities mode with its own game id, later                       | S    | spec |
| AT16 | Spec: ocean and region puzzles that are not country lookups           | S    | spec |

## Summit, next wave (`summit`)

Prior QoL rows B*, P*, H*, R*, G*, D01-D04, D06, X01-X04, X06-X07, M01-M07,
S02-S08, C*, Z01-Z04 are done. Do not repeat them.

| Id   | Item                                                                                | Size | Risk |
| ---- | ----------------------------------------------------------------------------------- | ---- | ---- |
| SU01 | Move buttons: long-press opens the glossary without leaving the turn                | S    | ui   |
| SU02 | Party pips: tap a fainted pip to scroll the log to that KO                          | S    | ui   |
| SU03 | Speed callout: also show "tie" and "Trick Room flips this" when relevant            | S    | ui   |
| SU04 | Forecast: label the range as an estimate, not a promise                             | S    | ui   |
| SU05 | Switch sheet: sort by speed, HP, or party order                                     | S    | ui   |
| SU06 | Switch sheet: type resist summary vs the foe's last move                            | M    | ui   |
| SU07 | Log: filter to KOs, switches, and crits                                             | S    | ui   |
| SU08 | Log: copy one turn as plain text                                                    | S    | ui   |
| SU09 | Field chips: tap weather or terrain for the one-line rule                           | S    | ui   |
| SU10 | HP bars: numeric percent option, off by default                                     | S    | ui   |
| SU11 | Low HP pulse respects reduced motion (static outline instead)                       | S    | ui   |
| SU12 | Lead picker: compare two party members side by side                                 | M    | ui   |
| SU13 | Draft: "coverage" tab lists types you cannot hit super-effectively                  | S    | ui   |
| SU14 | Draft: warn when two picks share a 4x weakness                                      | S    | ui   |
| SU15 | Hub: collapse finished challenges for the day                                       | S    | ui   |
| SU16 | Hub: pin one challenge as "I'll play this first"                                    | S    | ui   |
| SU17 | Off-day: next three dates, not only the next one                                    | S    | ui   |
| SU18 | Dex: sort by never used, by type, by generation                                     | S    | ui   |
| SU19 | Dex: a single species page with your record (used, wins)                            | M    | ui   |
| SU20 | Badges: a quiet case on the profile, not only inside Summit                         | S    | ui   |
| SU21 | HoF: search by trainer name                                                         | S    | ui   |
| SU22 | Replay: playback speed 1x / 2x / 4x independent of battle text speed                | S    | ui   |
| SU23 | Replay: scrubber by turn index                                                      | M    | ui   |
| SU24 | Sandbox: duplicate a saved team                                                     | S    | ui   |
| SU25 | Sandbox: type and speed totals in the save list                                     | S    | ui   |
| SU26 | Practice presets: "revenge of my last loss" uses the same foe six                   | S    | ui   |
| SU27 | Give-up on practice does not use official streak copy                               | S    | ui   |
| SU28 | Stale engine chunk: retry button that does not full-reload if the module can reload | M    | ui   |
| SU29 | Two-tab lock copy includes the device hint already stored                           | S    | ui   |
| SU30 | Settings: a "battle layout" density comfortable / compact                           | M    | ui   |
| SU31 | Colourblind patterns already exist; extend them to the type keyboard in draft       | S    | ui   |
| SU32 | Screen reader: announce the new active Pokémon after a switch                       | S    | ui   |
| SU33 | Monthly wrap (old D05): local stats card, no new scoring                            | M    | ui   |
| SU34 | Seasonal home treatment (old Z05): CSS only, no seed change                         | M    | ui   |
| SU35 | Spec: Showdown paste for gens other than the current sandbox (old X05)              | S    | spec |
| SU36 | Spec: bundled music track, rights noted before any asset lands (old S01)            | S    | spec |
| SU37 | Spec: easy and hard tier AI notes for players, no level change                      | S    | spec |
| SU38 | Spec: a doubles exhibition, own wording, future content version                     | S    | spec |
| SU39 | Coach: "why this mark costs a point" example on the first spend                     | S    | ui   |
| SU40 | Result: rematch in practice keeps the same seed and says so                         | S    | ui   |

## Account, auth, premium (`account`)

| Id   | Item                                                                     | Size | Risk |
| ---- | ------------------------------------------------------------------------ | ---- | ---- |
| AC01 | Sign-in: show which method last succeeded on this browser                | S    | ui   |
| AC02 | Magic link: "check the same inbox you typed" and a resend cooldown label | S    | ui   |
| AC03 | Password: strength meter using the existing HIBP path, no new rules      | S    | ui   |
| AC04 | Account: section jump links (profile, security, data)                    | S    | ui   |
| AC05 | Profile: display name preview on a fake home card                        | S    | ui   |
| AC06 | Sessions: "this device" badge and last seen in local time                | S    | ui   |
| AC07 | Revoke: confirm names the device, not only the row id                    | S    | ui   |
| AC08 | Export: a short "what is in the file" list before download               | S    | ui   |
| AC09 | Delete: checklist of what grace days still allow                         | S    | ui   |
| AC10 | Claim guest progress: preview counts (boards, streaks) before the POST   | M    | ui   |
| AC11 | Sync: "last synced" time and a manual sync button                        | S    | ui   |
| AC12 | Sync conflict: plain language when the server board is newer             | M    | ui   |
| AC13 | Premium: what Generate more unlocks, on the gate itself                  | S    | ui   |
| AC14 | Premium: trial days remaining on the account card                        | S    | ui   |
| AC15 | Billing portal errors: one sentence and a retry, no Stripe jargon        | S    | ui   |
| AC16 | Signed-out premium page: price, trial, and what stays free               | S    | ui   |
| AC17 | Turnstile failure: say the widget expired and offer a reset              | S    | ui   |
| AC18 | Lockout: tell the user to wait, without revealing which field failed     | S    | ui   |
| AC19 | Email change: show the pending address and how to cancel                 | S    | ui   |
| AC20 | Spec: passkey setup coach, only if the plugins are already on            | S    | spec |

## Admin (`admin`)

| Id   | Item                                                              | Size | Risk |
| ---- | ----------------------------------------------------------------- | ---- | ---- |
| AD01 | Shell: current section title in the document title                | S    | ui   |
| AD02 | Overview: link each KPI to the page that explains it              | S    | ui   |
| AD03 | Users: copy user id, and search by email without returning hashes | S    | ui   |
| AD04 | User detail: timeline of audit events for that id                 | M    | ui   |
| AD05 | Beta toggle: confirm copy states staff do not inherit beta        | S    | ui   |
| AD06 | Plays: filter by game, day, and outcome                           | S    | ui   |
| AD07 | Dailies: show generator version next to the puzzle id             | S    | ui   |
| AD08 | Glyph admin: theme note character count                           | S    | ui   |
| AD09 | Summit pool draft: diff summary against the previous saved source | M    | ui   |
| AD10 | Summit dex admin: search species and jump to the row              | S    | ui   |
| AD11 | Contact inbox: mark read locally so the list is scannable         | S    | ui   |
| AD12 | Email tools: preview the template with sample data, no send       | M    | ui   |
| AD13 | Audit: filter by action name                                      | S    | ui   |
| AD14 | Online: refresh age ("updated 20s ago")                           | S    | ui   |
| AD15 | Product analytics: empty-state copy when a chart has no rows      | S    | ui   |
| AD16 | Devtools: list registered game ids and their catalog status       | S    | ui   |
| AD17 | Tables: sticky header and a result count                          | S    | ui   |
| AD18 | Dangerous buttons: consistent confirm sheet, not `window.confirm` | M    | ui   |
| AD19 | Spec: a staff "what changed in content this week" page            | S    | spec |
| AD20 | Spec: alert email digest preview in admin, send stays on the cron | S    | spec |

## Style and layout (`web`)

| Id   | Item                                                                                   | Size | Risk |
| ---- | -------------------------------------------------------------------------------------- | ---- | ---- |
| SY01 | Audit sheets: every modal uses `.encore-sheet` measure and radius                      | M    | ui   |
| SY02 | One type scale: display titles Fraunces, UI Source Sans, no third family               | S    | ui   |
| SY03 | Game boards share a max width token so Summit and grids align in the shell             | S    | ui   |
| SY04 | Action row: primary pill, secondary ghost, same order on every result sheet            | M    | ui   |
| SY05 | Touch targets under 44px get a hit-slop pass (home tabs, archive days)                 | M    | ui   |
| SY06 | Dark paper theme as an alternate token set, default stays light                        | L    | ui   |
| SY07 | Focus rings visible on ink buttons, not only on light surfaces                         | S    | ui   |
| SY08 | Selection colour uses the accent token                                                 | S    | ui   |
| SY09 | Empty states: one illustration style (line grid), shared component                     | M    | ui   |
| SY10 | Loading: a single skeleton block for catalog cards                                     | S    | ui   |
| SY11 | Home cards: equal height per row, blurb clamps at three lines                          | S    | ui   |
| SY12 | Archive month grid does not overflow at 320px                                          | S    | ui   |
| SY13 | Settings pages: grouped sections with the account-card measure                         | M    | ui   |
| SY14 | Motion: one duration token for sheet enter, board solve, tab slide                     | S    | ui   |
| SY15 | Remove leftover one-off greys that are not `--encore-*` tokens                         | M    | ui   |
| SY16 | Header: game name truncates instead of wrapping the actions off screen                 | S    | ui   |
| SY17 | Footer links wrap with even gaps on small screens                                      | S    | ui   |
| SY18 | Spec: a "paper, ink, accent" style guide page in docs, not a new marketing site        | S    | spec |
| SY19 | Spec: per-game accent hue that stays inside the token contrast range                   | S    | spec |
| SY20 | Summit stages: a still frame while sprites load, already reserved, match the stage sky | S    | ui   |

## Accessibility pass (`web`)

| Id   | Item                                                               | Size | Risk |
| ---- | ------------------------------------------------------------------ | ---- | ---- |
| AX01 | Every icon-only button has an accessible name                      | M    | ui   |
| AX02 | Live regions for solve, loss, and invalid move on grid boards      | M    | ui   |
| AX03 | Sheets trap focus and restore it                                   | S    | ui   |
| AX04 | Colour is never the only win/loss signal (icon or word as well)    | M    | ui   |
| AX05 | Target size pass on the Glyph keyboard at 320px                    | S    | ui   |
| AX06 | `lang` on the document and on any species name that is not English | S    | ui   |
| AX07 | Reduced motion audit: confetti, path draw, heat sweep, HP pulse    | M    | ui   |
| AX08 | Form errors tied with `aria-describedby` on auth forms             | S    | ui   |
| AX09 | Archive calendar days are buttons with a full date name            | S    | ui   |
| AX10 | Skip link is the first focusable control                           | S    | ui   |
| AX11 | Spec: a manual screen-reader script for one daily per family       | S    | spec |
| AX12 | Spec: captions if a battle track is ever bundled                   | S    | spec |

## New games and modes (`spec` unless noted)

Original names only. No third-party puzzle titles in the product.

| Id   | Item                                                                                | Size | Risk |
| ---- | ----------------------------------------------------------------------------------- | ---- | ---- |
| NG01 | Spec: "Ferry" - a river-crossing logic daily, own rules text                        | S    | spec |
| NG02 | Spec: "Margin" - a nonogram-like fill with our own clue grammar                     | S    | spec |
| NG03 | Spec: "Switchback" - a one-way street loop, not a copy of a published grid          | S    | spec |
| NG04 | Spec: "Census" - Kinship-like ranks for cities' countries, or fold into Atlas       | S    | spec |
| NG05 | Spec: "Cadence" - a rhythm-free pattern memory on a grid (no audio required)        | S    | spec |
| NG06 | Spec: "Folio" - order a short original paragraph's sentences                        | S    | spec |
| NG07 | Spec: "Hinge" - connect pairs so every clue is used once                            | S    | spec |
| NG08 | Spec: Glyph phrase mode (two words, one board) as a practice drill first            | M    | ask  |
| NG09 | Spec: Summit "friend exhibition" using an already legal sandbox team, practice only | S    | spec |
| NG10 | Spec: a weekly "house puzzle" that is staff-authored and still uniquely solvable    | S    | spec |
| NG11 | Promote Lattice from beta: launch note, flag flip plan, no generator edit           | M    | ask  |
| NG12 | Promote Polar from beta: same as NG11                                               | M    | ask  |
| NG13 | Promote Crest from beta: same as NG11                                               | M    | ask  |
| NG14 | Promote Rung from beta: same as NG11                                                | M    | ask  |
| NG15 | Promote Needle from beta: same as NG11                                              | M    | ask  |
| NG16 | Promote Glyph Scaffold and Constraint: owner live decision, copy pass first         | M    | ask  |

## Delight (`web` / `summit`)

| Id   | Item                                                                        | Size | Risk |
| ---- | --------------------------------------------------------------------------- | ---- | ---- |
| DL01 | Solve pulse uses the accent token and stops after one cycle                 | S    | ui   |
| DL02 | Streak milestone (7, 30) is a sheet, once, local                            | S    | ui   |
| DL03 | Archive: a quiet mark on days you cleared every live family                 | M    | ui   |
| DL04 | Home: time-of-day greeting that does not affect seeds                       | S    | ui   |
| DL05 | Practice clear: different headline from the daily clear                     | S    | ui   |
| DL06 | Share image: player display name optional, off by default                   | S    | ui   |
| DL07 | Confetti stays off when reduced motion is set                               | S    | ui   |
| DL08 | Footer: a rotating original one-line tip, local list, no network            | S    | ui   |
| DL09 | Summit win: the existing sting does not overlap the result sheet voice line | S    | ui   |
| DL10 | Spec: a yearly local recap across games, after monthly Summit wrap exists   | S    | spec |
| DL11 | Empty catalogue: a single sentence and a link home, not a blank grid        | S    | ui   |
| DL12 | Contact form: success state that does not look like an error sheet          | S    | ui   |

---

## Counts

| Section                 | Ids       |       n |
| ----------------------- | --------- | ------: |
| Shell and home          | SH01-SH24 |      24 |
| Archive, streaks, share | PL01-PL24 |      24 |
| Stitch                  | ST01-ST16 |      16 |
| Quilt                   | QU01-QU12 |      12 |
| Weave                   | WE01-WE12 |      12 |
| Beta grids              | GP01-GP20 |      20 |
| Glyph                   | GL01-GL18 |      18 |
| Kinship                 | KN01-KN18 |      18 |
| Atlas                   | AT01-AT16 |      16 |
| Summit                  | SU01-SU40 |      40 |
| Account                 | AC01-AC20 |      20 |
| Admin                   | AD01-AD20 |      20 |
| Style                   | SY01-SY20 |      20 |
| Accessibility           | AX01-AX12 |      12 |
| New games               | NG01-NG16 |      16 |
| Delight                 | DL01-DL12 |      12 |
| **Total**               |           | **300** |

300 rows. About 230 are `ui` and can be attempted without a schema or seed
change. The `ask` and `spec` rows are intentionally not implementation tasks
until you say so.

## Suggested same-day waves

Independent lanes so subagents do not edit the same files:

| Wave | Lane            | Ids                                                                           | Touch                        |
| ---- | --------------- | ----------------------------------------------------------------------------- | ---------------------------- |
| A    | web             | SH01-SH06, SH10-SH12, PL01-PL05, PL23-PL24, DL04-DL05, DL11-DL12              | home, shell, archive, sheets |
| B    | grid            | ST01-ST03, QU01-QU03, WE01-WE03, GP06-GP10                                    | board components             |
| C    | letter          | GL02-GL05, GL09-GL10, GL14                                                    | letter-guess chrome          |
| D    | kin + atlas     | KN01-KN03, KN13, AT01-AT04, AT12                                              | kinship and atlas boards     |
| E    | summit          | SU01-SU05, SU15-SU18, SU27, SU32                                              | summit slots and hub         |
| F    | account + admin | AC01-AC09, AD01-AD03, AD13-AD15                                               | account and admin pages      |
| G    | style + a11y    | SY02, SY07-SY08, SY11-SY12, AX03, AX08-AX10                                   | tokens and shared chrome     |
| H    | spec only       | ST16, QU12, GP19-GP20, GL17-GL18, KN18, AT15-AT16, SU35-SU38, NG01-NG10, DL10 | docs, no runtime             |

Leave NG11-NG16, ST08, WE06, AT05, GL15, AC20, and anything that bumps a
generator or opens billing until you explicitly approve them.

## Log

- 2026-10-16: Board created from a pass over the catalog (`PLAYER_CATALOG`),
  home categories, play shell, account, admin, and the finished Summit and
  Glyph QoL lists. Not scheduled and not shipped.
- 2026-10-16: Implementation pass. Specs are notes in `docs/day-backlog-specs/`.
  `HELD` means the row stays `ask` until you approve it. No generator bump,
  no new public game id, no billing change.

### Status

Shell: SH01-SH18 DONE, SH19 SKIP (no Open Graph assets), SH20-SH24 DONE.
Play: PL01-PL15 DONE, PL16 SKIP (no remaining-free count), PL17-PL19 DONE, PL20 ALREADY, PL21 DONE, PL22 ALREADY, PL23-PL24 DONE.
Delight: DL01-DL05 DONE, DL06 SKIP (share images stay in Summit), DL07-DL09 DONE, DL10 SPEC, DL11-DL12 DONE.
Stitch: ST01-ST07 DONE, ST08 HELD, ST09-ST15 DONE, ST16 SPEC. ST10 is a path-shaped mark because archive rows have no path.
Quilt: QU01-QU11 DONE, QU12 SPEC.
Weave: WE01 ALREADY, WE02 ALREADY, WE03-WE04 DONE, WE05 ALREADY, WE06 HELD, WE07-WE11 DONE, WE12 SPEC.
Beta grids: GP01 ALREADY, GP02-GP13 DONE, GP14 ALREADY, GP15-GP16 DONE, GP17 SKIP (lock screen is not on the board), GP18 DONE, GP19-GP20 SPEC.
Glyph: GL01-GL14 DONE, GL15 HELD, GL16 DONE, GL17-GL18 SPEC.
Kinship: KN01-KN17 DONE, KN18 SPEC.
Atlas: AT01-AT02 DONE, AT03 ALREADY, AT04 DONE, AT05 HELD, AT06-AT08 DONE, AT09 ALREADY, AT10-AT14 DONE, AT15-AT16 SPEC.
Summit: SU01-SU16 DONE, SU17 ALREADY, SU18-SU19 DONE, SU20 SKIP (badge helper would pull the battle engine into the account bundle), SU21-SU34 DONE, SU22 and SU23 were already present and kept, SU35-SU38 SPEC, SU39-SU40 DONE.
Account: AC01-AC03 DONE, AC04 ALREADY, AC05-AC09 DONE, AC10 SKIP (no local streak counts), AC11 DONE, AC12 SKIP (sync has no newer-board signal), AC13-AC18 DONE, AC19 SKIP (email change returns ok only), AC20 HELD.
Admin: AD01-AD06 DONE, AD07 SKIP (dailies payload has no generator version), AD08-AD11 DONE, AD12 SKIP (templates are not on the client), AD13-AD18 DONE, AD19-AD20 SPEC.
Style: SY01 DONE, SY02 ALREADY, SY03-SY17 DONE, SY18-SY19 SPEC, SY20 DONE.
Access: AX01 ALREADY, AX02 ALREADY, AX03 DONE, AX04 ALREADY, AX05 ALREADY, AX06 ALREADY, AX07-AX10 DONE, AX11-AX12 SPEC.
New games: NG01-NG07 SPEC, NG08 HELD, NG09-NG10 SPEC, NG11-NG16 HELD.

- 2026-10-16: Verification. Typecheck and lint passed after three unused-binding fixes. `format:check` still fails on this checkout for the existing CRLF drift (about 490 files), not only these edits. Day-backlog Vitest: 12 files, 126 tests passed. Browser: home, Stitch (coach and next-number status), Glyph, Kinship (search and list/tree), Atlas (continent chips), Summit hub (pin and density), and `/admin` (staff gate). Account redirects home when signed out.
