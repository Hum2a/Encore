# Summit QoL backlog

Player-facing quality-of-life work for the Pokémon battle family after S13.
Not shipped to the site. Claim items here the same way as the
[agent forum](agent-forum.md): set status to `IN PROGRESS (<who>, <date>)`,
finish (code, tests, docs touch), mark `DONE`, and append a short log line.

## How to use

1. Read `CLAUDE.md` Summit invariants first. Official journals stay append-only:
   no official undo, restart or reroll.
2. Prefer one item (or a tight cluster of S-sized items) per session.
3. Keep diffs focused; match existing Summit UI patterns (`summit.css`, sheets,
   prefs in `apps/web/src/lib/game-prefs.ts`).
4. Ask the product owner before: shared migrations, deploys, bundled music
   licensing, or anything that changes fair-day / scoring rules.
5. When an item lands, add a What's new line only if players will notice it.

Status: `DONE`, `IN PROGRESS (<who>, <date>)`, `TODO`, `WONT` (with reason).

Size: `S` (hours), `M` (about a day), `L` (multi-day / design needed).

## Suggested first cut

| Wave            | Item ids                                      | Why                                      |
| --------------- | --------------------------------------------- | ---------------------------------------- |
| Quick wins      | B01, B05, B06, B09, H01–H03, R01–R02, S01–S02 | High feel, low risk                      |
| High leverage   | B08, B11, B12, P08–P09, H04, G01–G02, M01–M02 | Removes daily friction                   |
| Bigger projects | G01, X01–X03, D01, A03, S03                   | Need design or larger surface area       |

## Non-goals (do not file as QoL)

| Idea                         | Why not                                                              |
| ---------------------------- | -------------------------------------------------------------------- |
| Official undo / restart      | Breaks append-only journal and fair-day rules                        |
| Full foe sets before official battle | Turns competitive dailies into solved puzzles; practice-only OK |
| Auto-battle the daily        | Removes the product                                                  |

---

## Board

### Battle flow

| Id  | Item                                                                                         | Size | Status | Notes                                                                 |
| --- | -------------------------------------------------------------------------------------------- | ---- | ------ | --------------------------------------------------------------------- |
| B01 | Number keys 1–4 choose moves; optional 5–6 / Shift+n for switch                              | S    | DONE   | Merged `328665d`                                                      |
| B02 | Skip / hold-to-skip current message without changing global speed                            | S    | DONE   | Hold advance + Skip turn text                                         |
| B03 | Make remembered text speed (incl. turbo) obvious in battle chrome                            | S    | DONE   | Merged `e0e605d` - speed chip shows Turbo / 4×                        |
| B04 | Soft prompt to enable sound after first win (or reconsider default)                          | S    | DONE   | Merged `e0e605d` - result sheet prompt                                |
| B05 | Type + STAB / effectiveness chip on the move button itself                                   | M    | DONE   | Merged `1cbc814`                                                      |
| B06 | Persist collapsed panel choices (log, coach, foe preview, move details)                      | S    | DONE   | Wired via `collapseOpen` in battle-panel / battle-screen              |
| B07 | Inline “why can’t I switch?” when S / Pokémon is disabled                                    | S    | DONE   | switchDisabledHint                                                    |
| B08 | Forced-switch UX: highlight fainted, focus first healthy, no Esc when forced                 | M    | DONE   | Merged `1cbc814`                                                      |
| B09 | Give-up confirm shows streak risk on official                                                | S    | DONE   | Official streak copy                                                  |
| B10 | Dense-turn one-liner above the text box                                                      | M    | DONE   | Merged `bbe5783`                                                      |
| B11 | Compact damage range under move name when forecast pref on                                   | S    | DONE   | Merged `1cbc814`                                                      |
| B12 | Speed / outspeed callout after each switch-in                                                | M    | DONE   | Merged `1cbc814`                                                      |
| B13 | Sticky status / weather / terrain / screens chip row                                         | M    | DONE   | Merged `1cbc814` - field chips row                                    |
| B14 | Brief pause after faint before switch sheet (phones)                                         | S    | DONE   | Merged `1cbc814`                                                      |
| B15 | Practice: undo last turn from battle chrome, not only result sheet                           | S    | DONE   | Undo turn in battle bar                                               |

### Pre-battle / lead / draft

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| P01 | Soft recommended-lead hint without spending the coach mark           | M    | DONE   | Merged `00b7b45`                           |
| P02 | One-tap “same lead as last win on this challenge” when legal         | S    | DONE   | Merged `00b7b45`                           |
| P03 | Draft: filter by type / role; sort by speed or BST                   | M    | DONE   | Merged `844cf66`                           |
| P04 | Draft: undo last pick / clear all before lock                        | S    | DONE   | Undo / Clear all                           |
| P05 | Draft: live defensive / coverage hole summary of the six             | M    | DONE   | Merged `00b7b45`                           |
| P06 | Foe preview open by default on first play of a challenge             | S    | DONE   | Prefs + once-key                           |
| P07 | Stronger shiny-day banner + one-line “what shiny means here”         | S    | DONE   | Merged `00b7b45`                           |
| P08 | Start battle shows loading / ready on the button itself              | S    | DONE   | Loading engine / Ready badge               |
| P09 | Prefetch engine on hub idle, not only hover                          | S    | DONE   | Idle prefetch + hub conflict resolved      |

### Hub / discovery

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| H01 | Today’s Summit dashboard: every live challenge + your status         | M    | DONE   | Merged `007f4a5`                           |
| H02 | Primary CTA = Continue when an unfinished official exists            | S    | DONE   | Continue when lead progress                |
| H03 | Tier picker also in Settings (and clearer hub copy)                  | S    | DONE   | SummitTierPicker in settings              |
| H04 | Ruleset at a glance on hub (Gen, rain, inverse, LC, …)               | S    | DONE   | Merged `00b7b45`                           |
| H05 | “Also on today” sorts not-yet-played first                           | S    | DONE   | Dashboard sort order                       |
| H06 | Catalogue: “Playable today” + “My unfinished” filters                | S    | DONE   | Merged `007f4a5`                           |
| H07 | Catalogue remembers last filters                                     | S    | DONE   | localStorage key                           |
| H08 | Home Pokémon cards show W / L / in-progress glyph                    | S    | DONE   | Archive-style glyphs                       |
| H09 | Off-day page: Practice CTA + next official days                      | S    | DONE   | Merged `00b7b45`                           |

### Results / share / social

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| R01 | Result sheet: primary actions first; secondary under More            | M    | DONE   | Merged `d2b7aaa` / `915eebb`               |
| R02 | One-tap copy result as plain text                                    | S    | DONE   | Copy result via onShare                    |
| R03 | Share image: pick background / skin / shiny before export            | M    | DONE   | Merged `bbe5783`                           |
| R04 | Challenge-a-friend: editable beat score + link preview               | S    | DONE   | Merged `bbe5783`                           |
| R05 | After win: “Play another live challenge” carousel                    | S    | DONE   | Merged `bbe5783`                           |
| R06 | HoF parade shows score / turns / flawless on the plaque              | S    | DONE   | Merged `d2b7aaa`                           |
| R07 | Result “vs your best on this challenge”                              | S    | DONE   | Local HoF only for now                     |
| R08 | Friends leaderboard empty state with how-friends works               | S    | DONE   | Merged `bbe5783`                           |

### Gauntlet / replay gaps

| Id  | Item                                                                 | Size | Status | Notes                                                                 |
| --- | -------------------------------------------------------------------- | ---- | ------ | --------------------------------------------------------------------- |
| G01 | Gauntlet shareable replay (or staged replays)                        | L    | DONE   | Merged `cbc0ce5`                                                       |
| G02 | Long-battle replay fallback when URL token is too long               | M    | DONE   | Merged `cbc0ce5`                                                       |

### Meta (Dex / HoF / badges)

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| D01 | Dex progress %, never-used / never-won filters                       | M    | DONE   | wave2-meta                                 |
| D02 | Dex sync clarity (guest vs account, last synced)                     | S    | DONE   | wave2-meta                                 |
| D03 | Badge case: next-badge progress copy                                 | S    | DONE   | wave2-meta                                 |
| D04 | HoF: share trophy card; filter by tier / flawless                    | M    | DONE   | wave2-meta                                 |
| D05 | Monthly Summit wrap (shareable)                                      | L    | IN PROGRESS (Turtwig, 2026-12-13) | Hub wrap card from local play rows; PR open, not merged |
| D06 | Void / forfeit: clear streak explanation                             | S    | DONE   | wave2-meta                                 |

### Practice / archive / sandbox

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| X01 | Practice presets (today’s six, random hard, counter types)           | M    | DONE   | Merged `752b2f6`                           |
| X02 | Archive: jump to first unfinished / first loss                       | S    | DONE   | Merged `752b2f6`                           |
| X03 | Archive: tier filter + clearer void vs unfinished legend             | S    | DONE   | Merged `752b2f6`                           |
| X04 | Sandbox: save named teams locally                                    | M    | DONE   | Local only, never post                     |
| X05 | Sandbox: Showdown paste import/export beyond Gen 3 custom            | L    | TODO   | Stretch / parked overnight                 |
| X06 | Sandbox: fight today’s trainer with sandbox team (practice)          | M    | DONE   | Merged `bbe5783` - practice only           |
| X07 | Catalogue trials: cleared / best score on cards                      | S    | DONE   | Merged `752b2f6`                           |

### Mobile / a11y / performance

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| M01 | Battle log usable before 72rem (drawer / earlier breakpoint)         | M    | DONE   | Merged `8a806b4`                           |
| M02 | Larger move-grid touch targets on short phones; sticky action row    | S    | DONE   | Merged `8a806b4`                           |
| M03 | Reserve layout height while sprites / engine load                    | S    | DONE   | Merged `8a806b4`                           |
| M04 | Clearer stale-chunk / flaky network recovery copy                    | S    | DONE   | Merged `8a806b4`                           |
| M05 | Settings: haptics + SFX test buttons                                 | S    | DONE   | Merged `e0e605d`                           |
| M06 | Colorblind-safe type / damage cues (pattern + hue)                   | M    | DONE   | Merged `8a806b4`                           |
| M07 | Screen-reader turn summary                                           | M    | DONE   | Merged `8a806b4`                           |
| M08 | Real-device performance pass                                          | L    | TODO   | Also listed under forum owner item 11      |

### Settings / systems

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| S01 | Bundled Encore battle track + volume / mute                          | L    | TODO   | PARKED overnight: volume hooks only; no asset |
| S02 | Separate music vs SFX volumes                                        | S    | DONE   | Merged `e0e605d`                           |
| S03 | Settings: reset prefs; export/import prefs JSON                      | S    | DONE   | Merged `e0e605d`                           |
| S04 | One-time coach cost tip (don’t show again)                           | S    | DONE   | Merged `e0e605d` / board wire              |
| S05 | Two-tab lock: “Take over this tab”                                   | M    | DONE   | Merged `e0e605d` - battle-lock.ts          |
| S06 | Voided attempt: clearer next steps                                   | S    | DONE   | Merged `e0e605d` + void steps list         |
| S07 | Player-visible “verified” badge when server verify is on             | M    | DONE   | Gated UI merged `bbe5783`; verify still off |
| S08 | First-time tier switch blurb (same six; AI / levels change)          | S    | DONE   | Merged `e0e605d`                           |

### Rules clarity

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| C01 | Inverse / LC / hail / rain / monotype rule cards on hub + pre-battle | S    | DONE   | Merged `00b7b45`                           |
| C02 | Gen 1–2 quirk callouts when they matter                              | M    | DONE   | Merged `00b7b45`                           |
| C03 | World Tour card: explicit no Mega / Z / Dyna / Tera                  | S    | DONE   | Merged `00b7b45`                           |
| C04 | Item / ability one-tap glossary from team card                       | M    | DONE   | Merged `00b7b45`                           |
| C05 | “Legal in this challenge” tooltips in sandbox and draft              | S    | DONE   | Merged `00b7b45`                           |

### Delight (optional)

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| Z01 | Optional typewriter-off even at 1×                                   | S    | DONE   | Merged `bbe5783`                           |
| Z02 | Victory / defeat sting tied to sound pref                            | S    | DONE   | Merged `bbe5783`                           |
| Z03 | Lead crown / ball shake on switch-in                                 | S    | DONE   | Merged `bbe5783`                           |
| Z04 | Ensure HoF confetti fires once per fresh win only                    | S    | DONE   | Once per ceremonyKey                       |
| Z05 | Seasonal / shiny-week home treatment (no seed changes)               | M    | TODO   | Owner design                               |

---

## Log

- 2026-10-15: Backlog created from the post-S13 QoL brainstorm (battle, hub,
  results, gauntlet/replay gaps, meta, practice/sandbox, a11y, settings, rules
  clarity, delight). Linked from `agent-forum.md` and `docs/index.md`.
- 2026-10-15 (manager, Wave 0): prefs schema for B04/B06/S02/S03/S04/S08/Z01
  on branch `summit/qol-overnight`. See `qol-overnight.md`.
- 2026-10-15 (manager): Wave 1 Results merged (`d2b7aaa`). R01 R02 R06 R07 Z04 DONE.
- 2026-10-15 (manager): Wave 1 Hub merged (`007f4a5`). H01-H03 H05-H08 DONE.
- 2026-10-15 (manager): Wave 1 Draft merged (`844cf66`). P03 P04 P06 P08 P09 DONE.
- 2026-10-15 (manager): Wave 1 Battle merged (`328665d`). B01 B02 B07 B09 B15 DONE. Wave 1 complete.
- 2026-10-16 (manager): Wave 2 Meta merged (`a96a664`). D01-D04 D06 DONE.
- 2026-10-16 (manager): Wave 2 Practice merged (`752b2f6`). X01-X04 X07 DONE.
- 2026-10-16 (manager): Wave 2 BattleDeep merged (`1cbc814`). B05 B08 B11-B14 DONE. B06 wired with panels.
- 2026-10-16 (manager): Wave 2 Settings merged (`e0e605d`). B03 B04 S02-S06 S08 M05 DONE. Wave 2 complete.
- 2026-10-16 (manager): Wave 3 DelightRemain merged (`bbe5783`). Z01-Z03 B10 R03-R05 R08 X06 S07(gated) DONE.
- 2026-10-16 (manager): Wave 3 A11y merged (`8a806b4`). M01-M04 M06 M07 DONE.
- 2026-10-16 (manager): Wave 3 Rules merged (`00b7b45`). C01-C05 H04 H09 P01 P02 P05 P07 DONE.
- 2026-10-16 (manager): Wave 3 Gauntlet merged (`cbc0ce5`). G01 G02 DONE. Wave 3 complete.
