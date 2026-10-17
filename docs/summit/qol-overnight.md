# Summit QoL overnight status

Live board for the overnight manager run on branch `summit/qol-overnight`.
Claim details live in [qol-backlog.md](qol-backlog.md).

## Parked (still owner)

| Id  | Reason                                              |
| --- | --------------------------------------------------- |
| S01 | Volume/mute hook only; no bundled track asset       |
| M08 | Automated notes only; real-device pass is owner      |
| Z05 | Needs seasonal design                               |
| D05 | Stretch                                             |
| X05 | Stretch                                             |

## Waves

| Wave | Status | Notes                                      |
| ---- | ------ | ------------------------------------------ |
| 0    | DONE   | Prefs schema                               |
| 1    | DONE   | Battle / Hub / Results / Draft             |
| 2    | DONE   | BattleDeep / Practice / Meta / Settings    |
| 3    | DONE   | Gauntlet / A11y / Rules / Delight          |
| 4    | DONE   | Integrate, tests, Whats new, morning brief |

## Morning brief

### Shipped (player-visible clusters)

- Battle UX: move hotkeys, skip text, STAB/effect chips, damage ranges, field chips, outspeed callout, faint delay, forced-switch UX, dense-turn line, log drawer, touch targets, a11y live region, colorblind type cues, tab lock takeover, text-speed chrome, collapse persistence.
- Hub / practice: today dashboard, catalogue filters, home W/L glyphs, practice presets, archive jumps, sandbox saved teams + fight-today practice, rule cards, lead hints, off-day page, shiny banner.
- Results / meta: result actions + vs-best, HoF plaque/confetti once, share options, challenge beat score, play-another carousel, friends empty state, dex/badges/HoF filters, gated verified badge.
- Replays: long-URL fallback + gauntlet staged shares (G01/G02).
- Settings: music/SFX volumes, reset/import prefs, coach tip, tier blurb, haptic/SFX test, instant text.

### Failed / not shipped overnight

- S01 bundled battle track (parked - hooks only).
- M08 real-device perf pass (parked).
- Z05 seasonal home (parked).
- D05 monthly wrap, X05 Showdown paste beyond Gen 3 (stretch).
- B13 terrain chips incomplete (weather/screens/status landed; terrain not on BattleView yet).

### Click-test list (morning)

1. Official daily: draft/lead, battle moves 1-4, switch, give-up streak copy, result share/copy, HoF once.
2. Practice: undo turn, presets, sandbox fight today's trainer (practice only).
3. Settings: volumes, instant text, reset/export prefs, take over tab with two tabs.
4. Narrow phone: move touch targets, battle log drawer, sticky actions.
5. Replay: long battle share fallback; gauntlet stage share if available.
6. Hub: ruleset glance, rule cards, off-day page if today off.

### Residual risk

- CSS is appended multi-stream; visual regressions possible at breakpoints.
- Glyph commits also landed on this branch during the night - review `git log` before PR.
- S07 badge stays invisible until server verify is on.
- No deploy / no migrate / no push to main from overnight.

## Stream log

- Wave 3 agent ids: GauntletReplay `98ab07a1-7c8f-4438-bdc8-93e74438d73d`, A11yLayout `f4e8f13d-67ef-4152-9c21-9f24a65d82b0`, Rules `7f382daf-a5f7-4121-84fd-d1a567b2cef0`, DelightRemain `a7513f7e-d56a-473f-a19b-ca38352022ae`.
- 2026-10-16 (manager): DelightRemain merged (`abd1ffc` -> `bbe5783`).
- 2026-10-16 (manager): A11y merged (`e120835` -> `8a806b4`) after battle-panel + CSS resolve with Delight.
- 2026-10-16 (manager): Rules merged (`fce5a95` -> `00b7b45`) after CSS keep-both.
- 2026-10-16 (manager): Gauntlet merged (`f028c6d` -> `cbc0ce5`) after CSS keep-both. Wave 3 complete; Wave 4 integration.
