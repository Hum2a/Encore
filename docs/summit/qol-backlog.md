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
| B01 | Number keys 1–4 choose moves; optional 5–6 / Shift+n for switch                              | S    | IN PROGRESS (wave1-battle, 2026-10-15) | Arrows already work in `slots/move-menu.tsx`                          |
| B02 | Skip / hold-to-skip current message without changing global speed                            | S    | IN PROGRESS (wave1-battle, 2026-10-15) | Or “skip to end of this turn’s messages”                              |
| B03 | Make remembered text speed (incl. turbo) obvious in battle chrome                            | S    | TODO   | Pref already persists                                                 |
| B04 | Soft prompt to enable sound after first win (or reconsider default)                          | S    | TODO   | Pref `soundPromptDismissed` landed Wave 0; UI Wave 2                  |
| B05 | Type + STAB / effectiveness chip on the move button itself                                   | M    | TODO   | Not only in collapsible move details                                  |
| B06 | Persist collapsed panel choices (log, coach, foe preview, move details)                      | S    | TODO   | Pref `collapseOpen` landed Wave 0; wire panels in later waves         |
| B07 | Inline “why can’t I switch?” when S / Pokémon is disabled                                    | S    | IN PROGRESS (wave1-battle, 2026-10-15) | Trapped, locked, etc.                                                 |
| B08 | Forced-switch UX: highlight fainted, focus first healthy, no Esc when forced                 | M    | TODO   | `slots/switch-sheet.tsx`                                              |
| B09 | Give-up confirm shows streak risk on official                                                | S    | IN PROGRESS (wave1-battle, 2026-10-15) | “Ends today’s attempt and resets your streak”                         |
| B10 | Dense-turn one-liner above the text box                                                      | M    | TODO   | Helps Gen 1–2 / Gen 9 message spam                                    |
| B11 | Compact damage range under move name when forecast pref on                                   | S    | TODO   | Less expand/collapse                                                  |
| B12 | Speed / outspeed callout after each switch-in                                                | M    | TODO   | Pre-battle strip already exists                                       |
| B13 | Sticky status / weather / terrain / screens chip row                                         | M    | TODO   | Avoid stealing vertical space                                         |
| B14 | Brief pause after faint before switch sheet (phones)                                         | S    | TODO   | Respect reduced motion                                                |
| B15 | Practice: undo last turn from battle chrome, not only result sheet                           | S    | IN PROGRESS (wave1-battle, 2026-10-15) | Official undo stays forbidden                                         |

### Pre-battle / lead / draft

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| P01 | Soft recommended-lead hint without spending the coach mark           | M    | TODO   | Type matchup or coach-lite                 |
| P02 | One-tap “same lead as last win on this challenge” when legal         | S    | TODO   | Local HoF / last play                      |
| P03 | Draft: filter by type / role; sort by speed or BST                   | M    | IN PROGRESS (wave1-draft, 2026-10-15) | `draft-picker.tsx`                         |
| P04 | Draft: undo last pick / clear all before lock                        | S    | IN PROGRESS (wave1-draft, 2026-10-15) |                                            |
| P05 | Draft: live defensive / coverage hole summary of the six             | M    | TODO   |                                            |
| P06 | Foe preview open by default on first play of a challenge             | S    | IN PROGRESS (wave1-draft, 2026-10-15) | Collapsed afterward                        |
| P07 | Stronger shiny-day banner + one-line “what shiny means here”         | S    | TODO   |                                            |
| P08 | Start battle shows loading / ready on the button itself              | S    | IN PROGRESS (wave1-draft, 2026-10-15) |                                            |
| P09 | Prefetch engine on hub idle, not only hover                          | S    | IN PROGRESS (wave1-draft, 2026-10-15) | `summit-hub.tsx`                           |

### Hub / discovery

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| H01 | Today’s Summit dashboard: every live challenge + your status         | M    | IN PROGRESS (wave1-hub, 2026-10-15) | Not started / in progress / done           |
| H02 | Primary CTA = Continue when an unfinished official exists            | S    | IN PROGRESS (wave1-hub, 2026-10-15) | Archive marks already track this           |
| H03 | Tier picker also in Settings (and clearer hub copy)                  | S    | IN PROGRESS (wave1-hub, 2026-10-15) | Easy to miss on shell alone                |
| H04 | Ruleset at a glance on hub (Gen, rain, inverse, LC, …)               | S    | TODO   |                                            |
| H05 | “Also on today” sorts not-yet-played first                           | S    | IN PROGRESS (wave1-hub, 2026-10-15) |                                            |
| H06 | Catalogue: “Playable today” + “My unfinished” filters                | S    | IN PROGRESS (wave1-hub, 2026-10-15) | `battle-catalogue.tsx`                     |
| H07 | Catalogue remembers last filters                                     | S    | IN PROGRESS (wave1-hub, 2026-10-15) | localStorage                               |
| H08 | Home Pokémon cards show W / L / in-progress glyph                    | S    | IN PROGRESS (wave1-hub, 2026-10-15) | Like archive tiles                         |
| H09 | Off-day page: Practice CTA + next official days                      | S    | TODO   |                                            |

### Results / share / social

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| R01 | Result sheet: primary actions first; secondary under More            | M    | IN PROGRESS (wave1-results, 2026-10-15) | Still many buttons                         |
| R02 | One-tap copy result as plain text                                    | S    | IN PROGRESS (wave1-results, 2026-10-15) |                                            |
| R03 | Share image: pick background / skin / shiny before export            | M    | TODO   |                                            |
| R04 | Challenge-a-friend: editable beat score + link preview               | S    | TODO   |                                            |
| R05 | After win: “Play another live challenge” carousel                    | S    | TODO   |                                            |
| R06 | HoF parade shows score / turns / flawless on the plaque              | S    | IN PROGRESS (wave1-results, 2026-10-15) |                                            |
| R07 | Result “vs your best on this challenge”                              | S    | IN PROGRESS (wave1-results, 2026-10-15) | Local / synced HoF                         |
| R08 | Friends leaderboard empty state with how-friends works               | S    | TODO   |                                            |

### Gauntlet / replay gaps

| Id  | Item                                                                 | Size | Status | Notes                                                                 |
| --- | -------------------------------------------------------------------- | ---- | ------ | --------------------------------------------------------------------- |
| G01 | Gauntlet shareable replay (or staged replays)                        | L    | TODO   | `encodeReplayLink` returns null for gauntlet / cleared today          |
| G02 | Long-battle replay fallback when URL token is too long               | M    | TODO   | “Too long for a replay link” path in `summit-board.tsx`               |

### Meta (Dex / HoF / badges)

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| D01 | Dex progress %, never-used / never-won filters                       | M    | TODO   | Optional practice deep-link when legal     |
| D02 | Dex sync clarity (guest vs account, last synced)                     | S    | TODO   |                                            |
| D03 | Badge case: next-badge progress copy                                 | S    | TODO   |                                            |
| D04 | HoF: share trophy card; filter by tier / flawless                    | M    | TODO   |                                            |
| D05 | Monthly Summit wrap (shareable)                                      | L    | TODO   |                                            |
| D06 | Void / forfeit: clear streak explanation                             | S    | TODO   |                                            |

### Practice / archive / sandbox

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| X01 | Practice presets (today’s six, random hard, counter types)           | M    | TODO   |                                            |
| X02 | Archive: jump to first unfinished / first loss                       | S    | TODO   |                                            |
| X03 | Archive: tier filter + clearer void vs unfinished legend             | S    | TODO   |                                            |
| X04 | Sandbox: save named teams locally                                    | M    | TODO   | Never post                                 |
| X05 | Sandbox: Showdown paste import/export beyond Gen 3 custom            | L    | TODO   |                                            |
| X06 | Sandbox: fight today’s trainer with sandbox team (practice)          | M    | TODO   |                                            |
| X07 | Catalogue trials: cleared / best score on cards                      | S    | TODO   |                                            |

### Mobile / a11y / performance

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| M01 | Battle log usable before 72rem (drawer / earlier breakpoint)         | M    | TODO   | Side log today only at `min-width: 72rem`  |
| M02 | Larger move-grid touch targets on short phones; sticky action row    | S    | TODO   |                                            |
| M03 | Reserve layout height while sprites / engine load                    | S    | TODO   |                                            |
| M04 | Clearer stale-chunk / flaky network recovery copy                    | S    | TODO   | Beyond one-shot reload                     |
| M05 | Settings: haptics + SFX test buttons                                 | S    | TODO   |                                            |
| M06 | Colorblind-safe type / damage cues (pattern + hue)                   | M    | TODO   |                                            |
| M07 | Screen-reader turn summary                                           | M    | TODO   |                                            |
| M08 | Real-device performance pass                                          | L    | TODO   | Also listed under forum owner item 11      |

### Settings / systems

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| S01 | Bundled Encore battle track + volume / mute                          | L    | TODO   | PARKED overnight: volume hooks only; no asset |
| S02 | Separate music vs SFX volumes                                        | S    | TODO   | Prefs `musicVolume`/`sfxVolume` Wave 0; UI Wave 2 |
| S03 | Settings: reset prefs; export/import prefs JSON                      | S    | TODO   | Helpers in game-prefs Wave 0; settings UI Wave 2 |
| S04 | One-time coach cost tip (don’t show again)                           | S    | TODO   | Pref `coachTipDismissed` Wave 0; UI Wave 2 |
| S05 | Two-tab lock: “Take over this tab”                                   | M    | TODO   |                                            |
| S06 | Voided attempt: clearer next steps                                   | S    | TODO   | Practice / report                          |
| S07 | Player-visible “verified” badge when server verify is on             | M    | TODO   | Owner must enable verify first             |
| S08 | First-time tier switch blurb (same six; AI / levels change)          | S    | TODO   | Pref `tierBlurbSeen` Wave 0; UI Wave 2     |

### Rules clarity

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| C01 | Inverse / LC / hail / rain / monotype rule cards on hub + pre-battle | S    | TODO   | 2–3 bullets each                           |
| C02 | Gen 1–2 quirk callouts when they matter                              | M    | TODO   |                                            |
| C03 | World Tour card: explicit no Mega / Z / Dyna / Tera                  | S    | TODO   |                                            |
| C04 | Item / ability one-tap glossary from team card                       | M    | TODO   |                                            |
| C05 | “Legal in this challenge” tooltips in sandbox and draft              | S    | TODO   |                                            |

### Delight (optional)

| Id  | Item                                                                 | Size | Status | Notes                                      |
| --- | -------------------------------------------------------------------- | ---- | ------ | ------------------------------------------ |
| Z01 | Optional typewriter-off even at 1×                                   | S    | TODO   | Pref `instantText` Wave 0; wire Wave 3     |
| Z02 | Victory / defeat sting tied to sound pref                            | S    | TODO   |                                            |
| Z03 | Lead crown / ball shake on switch-in                                 | S    | TODO   | Reduced motion off                         |
| Z04 | Ensure HoF confetti fires once per fresh win only                    | S    | IN PROGRESS (wave1-results, 2026-10-15) | Guard remounts                             |
| Z05 | Seasonal / shiny-week home treatment (no seed changes)               | M    | TODO   | Owner design                               |

---

## Log

- 2026-10-15: Backlog created from the post-S13 QoL brainstorm (battle, hub,
  results, gauntlet/replay gaps, meta, practice/sandbox, a11y, settings, rules
  clarity, delight). Linked from `agent-forum.md` and `docs/index.md`.
- 2026-10-15 (manager, Wave 0): prefs schema for B04/B06/S02/S03/S04/S08/Z01
  on branch `summit/qol-overnight`. See `qol-overnight.md`.
