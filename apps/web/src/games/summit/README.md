# Summit web client

The staff set builder supports bulk review/add, exact-duplicate skipping, per-set
metadata, cart filtering and export, one-step cart undo, text-file imports, EV
presets and explicit IV controls. Cart, import text and draft fields recover from
`encore:admin-set-builder:v1` on the same device; unavailable storage is reported.
Switching rulesets asks before clearing work. Smogon responses are cached for the
page session and ignored after changing species or format. Appending assigns unique
ids to unnamed alternate sets; explicit id conflicts and invalid weights leave the
cart intact. All publication validation remains in the offline pipeline.

The Summit battle UI for `apps/web`. Game rules live in `@encore/game-summit`; the simulator runs only in the lazy `@encore/battle-engine` worker. Everything here is lazy-loaded with the board, so none of it lands in the main bundle; the `summit-board-*`, `summit-content-*`, `summit-ui-*` (shared web modules and the stylesheet), `summit-archive-*` and `summit-credits-*` files have their own budget in `scripts/size.mjs`. Settings live in `../summit-settings.tsx` and the intro in `../game-intros.tsx`.

## Pieces

| File                   | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `summit-board.tsx`     | The board (`GameBoardProps`): hub, then pre-battle, then the battle panel, result sheet and replay viewer. Takes the daily lock `encore:summit:<gameId>:<date>`. Share copies `summitShareText` to the clipboard.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `summit-hub.tsx`       | Today's challenge card, status, local-time countdown to 00:00 UTC, links (leaderboard, archive, practice) and how to play. Prefetches the engine on hover/focus of the main button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `pre-battle.tsx`       | Six team cards with Set as lead, Red's full sets, the speed check strip, Start battle and Practice today's six.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `battle-panel.tsx`     | Battle screen plus keyboard (S opens switch, Enter advances, Esc closes), give-up `alertdialog`, the collapsible turn log, Waiting / failure states and the forced switch sheet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `replay-viewer.tsx`    | Re-simulates the finished journal in a fresh worker (hash-checked per step) and scrubs through the frames with play, pause and speed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `summit-helpers.ts`    | Pure helpers: `SUMMIT_HOW_TO`, `nextUtcMidnight`, `formatCountdown`, `speedOrder`, `seenSlots`, `groupLog`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `engine.ts`            | `prefetchSummitEngine()` (warm one worker on hub hover/focus; the next battle takes it), `takeBattleClient()`, `supportsBattleEngine()` and `holdBattleLock()` (`navigator.locks`, one tab per official battle).                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `use-battle.ts`        | `useBattle({ puzzle, playState, onMove, trainerName, queue, lockKey, forecast })`. Owns the worker: `start(lead)` persists the lead and `start` before booting the engine; `choose(action)` saves the worker's record through `onMove` before animating it; `forfeit()`; `reload()`. Restore re-simulates the saved journal (`replay` with every log hash); `replay_rejected` / `version_mismatch` dispatch `{ type: 'void' }` and show a notice. Engine work over 300 ms shows Waiting; after three failures in a row it offers "Report a problem". The worker is disposed on unmount. Read-only when another tab holds the lock or the Locks API is missing. |
| `use-message-queue.ts` | Plays each turn's `MessageEvent`s one at a time (text speed, auto-advance, advance, skip). Quiet events (HP drains) land with the next visible message; turn markers go to the log only. The whole batch goes to the live region at once (assertive when something fainted) so fast text never drops an announcement. The record's snapshot replaces the derived view when the batch ends.                                                                                                                                                                                                                                                                     |
| `battle-view.ts`       | Pure display state: `viewFromSnapshot` and `applyDelta` (HP, status, boosts, switch-ins, weather, side conditions).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `battle-screen.tsx`    | The battle layout composed from slots (used by the board and the gallery). Integer sprite scale: 1 on phones, 2 from 40rem.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `slots/`               | Pure, props-only slot components: `Stage`, `Sprite`, `HpBox`, `PartyPips`, `TextBox`, `MoveMenu` (2x2, arrow keys), `MoveInfo`, `SwitchSheet` (forced: no cancel), `ResultSheet`, `TeamCard`, `TrainerCard`, `LeaderboardRow`, `ReplayScrubber`. `SummitSkinProvider` applies a skin; `useSkin()` (in `slots/registry.ts`) returns its slots.                                                                                                                                                                                                                                                                                                                  |
| `skins/`               | Skin registry. `encore` (launch) is `skins/encore/tokens.css`: every `--summit-*` variable, including our own 18-type palette. A new skin adds a token class, a sprite style and optional slot overrides; `gba-classic` and `gen5-animated` are the planned ones.                                                                                                                                                                                                                                                                                                                                                                                              |
| `stages/snow-peak.tsx` | Mt. Silver: layered SVG drawn from the location palette, plus a snowfall overlay that is hidden under `prefers-reduced-motion` (the location's `reducedMotion: 'hide'`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `dev/`                 | Fixtures gallery (`/summit/dev/fixtures`, Vite dev only, so production builds contain no chunk for it) and `ui-fixtures.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Prefs (`useSummitPrefs` in `src/lib/game-prefs.ts`, key `encore:summit-prefs`): `textSpeed` normal or fast, `autoAdvance`, `animations`, `damageRanges` (default on), `sound`, `haptics`, `skin`.

## Fixtures gallery and visual snapshots

`npm run summit:ui-fixtures` plays seeded battles with launch content and the real engine and records, for each UI state, the puzzle, the snapshots before and after one step and that step's protocol: lead pick, battle start, every status, critical hit, super effective, immune, sandstorm, rain, forced switch, won, lost and draw. Struggle-only, 18-character names and void are marked synthetic (edits of recorded states); "All 18 types" shows the palette. The draw is rare, so the script takes several minutes.

Open `/summit/dev/fixtures` in `npm run dev` to see every state for every skin; `?fixture=<id>&skin=<id>` shows one. `e2e/visual.spec.ts` screenshots each fixture for each skin at mobile and desktop (`npx playwright test e2e/visual.spec.ts -g "Summit fixtures"`, add `--update-snapshots` after a deliberate design change and review the diffs).

## Platform integration (S8)

- **Host adapter.** `routes/game-host.tsx` asks a `GameHostAdapter` (`routes/host-adapters/`) for everything game-specific: difficulty, storage keys, restore validation, counters, result and share, Next, practice routes. Summit's light adapter (`routes/host-adapters/summit.ts`) stays in the main bundle; `host-adapter.ts` here adds the hooks that need the package (journal validation against frozen content, catalogue and override puzzles, practice-today, the battle payload) and loads with the module.
- **Plays.** A play starts at Start battle (not on load), completes on a win and fails on a loss, draw or give up (which resets the daily streak); a void posts nothing. Finished plays carry `battle` (`battlePayload`). Elapsed time comes from the wall clock because Summit shows no timer.
- **Daily date.** The host pins the daily's date while a battle is in progress, so a battle started at 23:59 UTC keeps its date; the next daily appears once the pinned day rolls at the lead pick.
- **Practice.** `/summit/practice` (random team), `/summit/practice?today=YYYY-MM-DD` (that day's six on fresh seeds, its own save slot) and curated trials (`?token=summit-cat-v1-medium-NNNN`, played from the stored encoded puzzle). The result sheet offers "New practice battle".
- **Archive.** `summit-archive.tsx`: a month calendar of past days (today and later are locked; the host also refuses `/summit/d/<today>`), marked won, lost, draw, voided or unfinished from this device's saves (`archive-marks.ts`). An unfinished daily resumes there as an archive play.
- **Sync.** Signed-in sync applies `mergeJournals` to Summit keys before uploading (`lib/progress-sync.ts`): a divergent local battle is replaced by the account copy and the board offers a reload. Guest journals reach the account through the post-sign-in sync after the claim.
- **Overrides.** `GET /v1/puzzles/summit?mode=daily&date=...` returns a staff `summit_daily_overrides` puzzle when one exists; 404 means the client generates. In-progress saves are restored first, and staff can only override future dates, so an override never replaces a started battle.
- **Recovery.** A stale engine chunk (`engine_unavailable`) or Summit module chunk triggers the shared one-shot reload.
- **Analytics.** `summit_engine_loaded {ms}`, `summit_lead_set`, `summit_battle_start {mode, lead}`, `summit_battle_end {outcome, turns, left, score, forfeit, switches}`, `summit_replay_viewed`, `summit_report_viewed`, `summit_replay_rejected`, `summit_worker_error {code}` and `battle_unknown_protocol {kind}` (once per kind per session).
- **Notices.** The hub's "About Summit" and the Terms page show the not-affiliated notice and credits (`summit-credits.tsx`, lazy). Privacy lists the IndexedDB saves, `encore:summit-prefs` and the tab lock.

## Leaderboard (S9)

`summit-leaderboard.tsx` renders `/summit/leaderboard` (lazy from `routes/leaderboard.tsx`): Today, Season, Streaks and All-time tabs; Everyone and Friends; date and month pickers; a pinned percentile and rank line; the 50-point score chart; expandable `LeaderboardRow` slots with the score breakdown (`slots/score-breakdown.tsx`, shared with the result sheet) and View replay for closed days (the stored journal is re-simulated in the battle worker by `ReplayViewer`). Pure pieces live in `leaderboard-helpers.ts`. After an official daily the result sheet's `rankSlot` shows "Top N% ... rank R" from `GET /v1/summit/:game/stats/:date`.

## v1.1 (S11)

- **Replay links.** `replay-page.tsx` (`/summit/replay/<token>`), shared from the result sheet.
- **Battle report.** `battle-report.tsx` asks the worker for `analyzeBattle` over the journal (`report` RPC); opened from the result sheet and the replay viewer.
- **Practice undo.** `useBattle().undo()` saves `{type:'undo'}`, then re-simulates the shorter journal in a fresh worker.
- **Challenge a friend.** `lib/summit-challenge.ts` (dependency-free) builds and parses `/summit/challenge` links; the board shows the target and the verdict.
- **Today's battle stats.** `today-stats.tsx` (`TodayStatsPanel`, `ScoreChart`), fed by `/v1/summit/:game/stats/:date` once the official result is in.
- **Sound and haptics.** `battle-cues.ts` maps protocol lines to cues; `use-battle-feedback.ts` plays them while messages play (Summit `sound` / `haptics` prefs).
- **Share image.** `share-card.ts` (lazy) draws `summitShareCard` on a 1200×630 canvas. Today's official battle hides the six.
- **Hall of Fame.** `hall-of-fame.tsx` (parade and `/summit/hall-of-fame`) with `hall-of-fame-store.ts` (local list plus won battles from the play-state store).
- **Free battle.** `sandbox-page.tsx` (`/summit/sandbox`). Team builder, lead pick and battle on `sandboxContent`; never saved or posted; Premium gate via `fetchEntitlement`. `useBattle`, `BattleReportSheet` and `ReplayViewer` take an optional `content` for this.
- **Analytics.** Adds `summit_share_image {outcome}`.

## v1.2 (S12)

- **Challenges from content.** `games/registry.ts` (catalog, lazy modules), `workers/summit-generators.ts` (generate worker), `game-intros.tsx` and the hub's "Also on today" all read `@encore/game-summit/challenges`. `challenge-registry.test.ts` checks every challenge end to end.
- **Off days.** The Summit host adapter's `blockedReason` shows the next visit for weekly challenges (`offDayReason`).
- **Draft.** `draft-picker.tsx`; the board fights with `battlePuzzle(playState)`.
- **Coach.** `coach-panel.tsx` in PreBattle; the host counts it as a hint; boards show a "C" mark (`LeaderboardRow` `coached`).
- **Badges.** `badge-case.tsx` on the hub (account badges from `GET /v1/summit/badges`, merged with `badges-store.ts` on the device); the result sheet names new ones.
- **Skins.** `skins/gba-classic` and `skins/gen5-animated` (class lists layer on encore). Visual baselines cover every fixture for all three skins.
- **Shiny day.** `shiny-context.ts` gives the slot to team cards and the battle sprite.
- **Stages.** `stages/backdrops.tsx`: `cave`, `arena`, `sea`, `meadow` and the static `fog` overlay.
- **Analytics.** Adds `summit_coach_used`.

## v1.2 feedback round

- **Stage.** `stages/platforms.tsx` holds the platform anchors that both the backdrops and `.summit-stage__foe` / `__ally` use; keep them in step.
- **Controls.** Speed button (`SPEEDS` in `use-message-queue.ts`), click-through `TextBox`, Team view and Info summaries in `SwitchSheet` (`mode`, `summary`), side log at 72rem and up, `onHome` on the result sheet.
- **Share.** `summitShareCard` has a `foe` side; `drawShareCard` takes `{ player, foe, trainer }` images.
- **Home.** `routes/home-categories.tsx` (tabs) and `routes/home-summit-cards.tsx` with helpers in `lib/battle-cards.ts`; card tint and series come from the challenge manifest.
- **Hall of Fame.** Trophy cards with `trophyTier` and `hallOfFameStats` in `hall-of-fame-store.ts`.

## Lazy challenge content (S13 follow-up)

`loadGameModule` and `SUMMIT_GENERATORS` call `loadSummitModule` from
`@encore/game-summit/lazy`: a challenge loads its pinned dependencies (all
versions for archive/restore, plus gauntlet stages), and only the page loads
description text. `components/summit-content.tsx` gates direct-entry replay
and leaderboard readers on that challenge's content; sandbox, Dex and Hall of
Fame explicitly load the full catalog. It shows loading/error states, retries
failed fetches and ignores stale completions during route changes. The dev
fixture gallery and determinism harness prepare content too.

Home daily tiles read Summit outcomes directly from saves, so listing all
battle cards does not download their teams. A failed module load is evicted
from the registry's promise cache so navigating back can retry it.

The Vite build shares compact, hashed `summit-data-*.json` assets between the
page and generate worker. `scripts/size.mjs` counts all of them in the existing
Summit budget; `WEB_DIST_DIR` can point it at an isolated production build.
