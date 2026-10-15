# 24. Pokémon battle family (Summit)

Date: 2026-10-13

## Status

Accepted

## Context

Encore is adding a deterministic Pokémon battle daily under its own game name, Summit. Red on Mt. Silver is the first challenge (`gameId: summit`); later trainers and locations are data-driven challenges with separate game ids. A battle has many possible action sequences, so grid-puzzle solution uniqueness cannot express its fairness. The simulator also requires an explicit boundary from statically registered game modules, replay-safe persistence and a separate download budget.

The product owner accepts official Pokémon names, art and data for this family under the [ADR 0003 addendum](0003-own-generated-vs-mirror.md#addendum-2026-10-13). Decisions D1-D11 and implementation constraints are recorded in the [build plan](../summit-build-plan.md).

## Decision

- **Pinned engine, lazy worker:** use an exact `@pkmn/sim` version recorded as `engineVersion` in each puzzle and journal. The initial engine implementation pins `@pkmn/sim@0.10.11`, matching the plan's measured candidate. Runtime simulation is reached only through the lazy module battle worker. The full engine may be used separately by Node content validation and offline balance tooling. Runtime learnsets, legality and text may be stubbed only with differential parity tests against the full build.
- **Worker authority:** the battle worker is the only runtime simulator. `@encore/game-summit` and its registries never import the sim. Its `GameModule` is a pure reducer over worker-produced `TurnRecord`s containing `action`, `logHash`, `snapshot` and `outcome`. The board owns the worker client and dispatches records through `onMove`; the host owns saves, timers and API calls. No engine-core contract change is needed.
- **Append-only replay:** journals pin the initial team, lead, date, seeds, generator, content and engine versions, then append actions and log hashes. Every restored journal is re-simulated by the worker and hash-checked before play resumes. Strip `|t:|` timestamp lines before hashing. A replay or version mismatch dispatches `void` with a notice: no result, no streak change and no second official attempt for that date. Journal conflicts keep completed over in-progress, an extension over its prefix, and the server copy over a divergent local copy; the divergent attempt is voided.
- **Fair day invariant:** the same UTC date, challenge and pinned versions give everyone identical six Pokémon, battle seed and AI seed. Generation uses `makeRng` forks (`team`, `battle`, `ai`), with battle and AI randomness isolated. Static pure balance checks reject unsuitable teams and retry using `retrySeed`; simulated balance checks run offline. `solve` / `isUnique` are trivial on valid puzzles, following the Kinship explicit-answer precedent. This replaces solution uniqueness for Summit only; it does not claim every action sequence wins.
- **Input exception:** native buttons plus keyboard controls (arrows, Enter, `S`, Esc) dispatch the same battle actions, following Glyph and Kinship. Grid games retain their `usePointerInput` invariant. Battle controls still require focus states, 44 px targets, live regions, text HP and reduced-motion support.
- **Daily rules:** 00:00 UTC is the day boundary, with the countdown also showing its local time. Launch exposes only `difficulties: ['medium']`. One official attempt per day per identity, lead locked at start, no restart/reroll/undo. A win defeats all six opponents; fainting all player Pokémon, forfeiting, mutual last faint or the 500-turn cap are loss paths (ties displayed as Draw). Practice and archive do not affect daily streaks; today is excluded from archive play. A live battle crossing midnight retains its start date.
- **Engine upgrade policy:** upgrades cut over at 00:00 UTC, bump `generatorVersion` and re-pin golden fixtures. Old-engine in-progress official battles are voided with a notice; completed results remain historical records. Preserving a result does not imply an incompatible engine can replay its old journal; never silently reinterpret it under a new engine.
- **Frozen content:** published pool, trainer and challenge snapshots are append-only and immutable. Changes create a new version with a UTC schedule cut-over; old snapshots remain available for archive dates. Puzzles pin `generatorVersion`, `contentVersion`, `rulesetId`, modifiers and `engineVersion`. No `Math.random` or `Date.now` in `packages/battle-engine` runtime code; Node build/scripts tooling is excluded from that runtime lint scope.
- **Accepted integrity limits (D10, §12):** trust client simulation at launch. Technically skilled players can inspect or scout client seeds and results, as with Glyph and Kinship; replay checks do not establish server-verified anti-cheat. Practice and archive never reuse today's official battle seed, official journals cannot restart, first completion is final, and the server computes score from bounded result fields rather than accepting a client score. Store journals and engine versions for optional future server re-simulation. Public opted-in leaderboard replays open only after their UTC day closes; moderation and replay visibility provide additional deterrence. Client clock manipulation retains Encore's existing daily exposure.
- **Separate engine bundle budget (D9):** exclude `assets/battle-engine-*` from the planned 2,200 KB main bundle total and check the lazy worker separately at **2.6 MB raw / 600 KB gzip**. This decision documents the later size-check change; it does not change the current size script. Self-hosted sprites live outside the JavaScript budget.

## Consequences

Summit fits Encore's registry and `GameModule` interface without pulling the simulator into the web shell or generate worker. New challenges share the factory and platform while retaining independent seeds, plays, streaks, catalogues and boards. Content can expand while preserving historical snapshots.

Replay validation, exact pins, frozen snapshots and worker parity tests become required implementation gates. Engine upgrades deliberately invalidate unfinished official attempts, and old completed records may outlive replay compatibility. Launch leaderboard results are bounds-checked client claims, not independently verified battles.

The reusable [battle-engine foundation](../../packages/battle-engine/README.md) is implemented locally; Summit content, GameModule, renderer and platform integration remain future work. See the [product specification](../../encore-summit-spec.md), [full build plan](../summit-build-plan.md) and [build prompts](../../encore-summit-build-prompts.md).

## Addendum 2026-10-14: pre-validated daily index

**Context.** The S10 balance report simulated each date's official six against Red with a "competent" player bot (the `heuristic` AI, a port of the trainer simulator's rule player). With only the static fair-day checks, 25 of the 90 dates from 2026-11-01 (27.8%) fell outside a 15-85% competent-bot win rate: some days were nearly unwinnable and others trivial. The static checks only reject unfair teams; they cannot see how a team fares against Red's specific six.

**Decision.** Official dailies use a **pre-validated daily index** (build plan section 4.3).

- `npm run summit:daily-index` walks each date's fair-day attempts in order. It skips those that fail the static checks, simulates the competent bot on the rest, and pins the first attempt whose win rate sits inside a 20-80% band (the gate is 15-85%, so there is margin). If no candidate is inside, it keeps the one closest to 50%.
- The choice is frozen in `packages/game-summit/src/generated/daily-index.json`, keyed by challenge version.
- `generateSummit` reads it as a pure lookup, and only when the seed is that day's `dailySeed`. Practice, archive variants and catalogue puzzles are unchanged.
- The file is append-only, like frozen content: a date's entry never changes once written, and new challenge versions get their own key.
- Dates past the end of the index fall back to the static checks.
- The nightly `summit:balance` gate covers the next 90 days. Extending the index is a release task on the launch watch list; the index runs to a year ahead.

**Consequences.**

- Determinism is unchanged: same seed, date and pinned versions give the same puzzle everywhere.
- Before launch, no daily had shipped, so pinning the first year's dates changed no live puzzle. The generate goldens and scripted e2e dates were re-pinned in the same change.
- The index adds a few KB to the lazy Summit chunk.
- The competent bot is a model, not a person. The band is tuned against it, and the two-week production watch compares real win rates (section 17, P6).

## Addendum 2026-10-14: Summit daily overrides (S11)

**Decision.** Staff overrides for Summit dailies live in their own table, `summit_daily_overrides`, not in `daily_index` / `puzzle_pool`.

- An override is an encoded puzzle that must decode against frozen content, use the challenge version live that date and pass every static fair-day check (`validateSummitOverride`).
- Overrides are allowed for **future UTC dates only**. A started battle keeps its own puzzle and is verified against the puzzle that was official when it began, so changing today or the past would void real attempts.
- Every change writes `admin_audit`. The play path only reads the table (RLS ENABLE + FORCE).
- `/admin/summit` shows the competent-bot win rate per pinned date from `generated/daily-index-stats.json`. That file is reachable only through `@encore/game-summit/admin`, so it never ships to the browser.

**Consequences.** Overrides follow the Glyph rules: in-progress saves are never replaced and every change is audited. An override has no simulated win rate until it becomes part of a future index run.

## Addendum 2026-10-14: roster, modes and badges (S12)

**Decisions.**

- **Challenges stay content.** `summit:content` emits a small challenge manifest; the catalog, lazy modules, generate worker, intros and hub derive from it. A test adds a trainer and challenge from files alone, and another checks every manifest challenge is registered end to end.
- **Weekly challenges keep to their days.** A `rotation` schedule gives each trainer (and each twist) one week in its cycle. Official battles exist only on scheduled days (plus the pre-launch preview); the client blocks other days with the next visit, and `verifyBattleSubmission` refuses results from them. Each challenge has its own daily index (`challenge@version` keys), so every official day sits inside the competent-bot band.
- **Draft is journaled.** The puzzle carries the twelve-set offer; the kept six are a `draft` move before the battle and are part of the journal, verified on the server, merged in sync and carried by replay links. The puzzle encoding accepts up to twelve set ids (existing puzzles are unchanged).
- **Coach is a hint.** It is journaled, costs 25 points (formula v1 already had the term, so `score_v` stays 1), counts as a hint on the play and marks the result on the board.
- **Badges are server-awarded for accounts.** From verified official results and streaks, never practice; `GET /v1/summit/badges` re-derives missing ones from history (covering claimed guest results). Guests keep badges on the device.
- **Skins are cosmetic.** `gba-classic` and `gen5-animated` layer on the encore tokens; animated sprites fall back to still ones under reduced motion. The shiny day is a deterministic, visual-only roll.

**Consequences.** Three or four Summit games run on a typical day (Red, the draft, the trainer of the week, a twist). Each needs its own daily index extension as part of the release checklist. The `gen5ani` sprites add about 12 MB of static files (not the JS bundle), loaded only with that skin.

## Addendum 2026-10-15: v2 (S13)

**Decisions.**

- **D6 opens: difficulty tiers share the six.** Every tier of a date has the same six, battle seed and AI seed (the pre-validated medium daily), so the fair-day pin covers all three; `dailySeed(id, date, tier)` maps to the medium daily inside `generateAtTier`. Puzzles carry `tier` only off medium (an `|e` / `|h` suffix), so medium encodings never change. Easy is greedy with a 40% slip, medium the trainer's own AI, hard the competent heuristic that also takes every sure knockout, with the trainer's team 5 levels up (a mind alone did not make mistake-free trainers harder). Each tier keeps its own daily, streak, board, season and day stats (migration 0019 keys them by `difficulty`).
- **New generations are rulesets, not code.** Gen 1 sets carry no ability, item or nature (stored as No Ability / Serious with max DVs and stat experience); Gen 4 uses per-move categories. Mechanics coverage is per generation: Gen 3 keys stay unprefixed, others are prefixed (`gen1/move:...`), and every one has a pinned fixture on its own ruleset. The translator knows the generation (Gen 1 says "Special").
- **Gauntlets are one attempt over several battles.** Won battles move to `cleared` (append-only) and the play returns to the lead phase, which is also how a run resumes between battles. HP and PP carry; between battles survivors regain `restore`% and fainted Pokémon return with `revive`% (balance: with no revive no bot ever won). Later battles take seeds derived from the puzzle's AI seed. Gauntlets have their own game id (so their own board) and score version 2 (pace and KOs scale with the number of battles).
- **Server verification is opt-in.** The re-simulation core is pure with the engine injected; the Worker loads a separately built engine module (`summit:verify:engine`) only when `SUMMIT_SERVER_VERIFY` is set, so the default bundle never carries the simulator. Verdicts go to `battle_results.verify_*`; mismatches are listed for moderation and nothing is hidden automatically. An ops script (`summit:verify`) runs the same checks from Node on any plan.
- **The set builder is sandbox-only.** Gen 3 legality (species with mirrored art, their abilities, moves learnable by them or their earlier forms, items) is a generated JSON loaded as its own lazy chunk; custom sets join the chosen pool for one unrecorded battle.

**Consequences.** Three more challenges need daily-index extensions each release. The verify engine is about 2 MB raw / 430 KB gzip when deployed, and needs a paid Workers plan for the CPU.

## Addendum 2026-10-15: battle catalogue, World Tour and staff drafts

- The browsable battle catalogue filters trainers by region, battle ruleset and challenge type. This is separate from numbered puzzle progress.
- A new, frozen Gen 9 rotation represents species from all nine introduction generations. Exhibition trainers keep Encore-authored sets and copy. Existing challenge versions and historical outputs stay unchanged.
- Shared staff sources live in `summit_pool_drafts` (migration 0020), with FORCE RLS, owner-only access and audited creation/submission. Saved sources are immutable through the API. Review requests enter the existing offline content release process; the admin panel cannot inject unvalidated pools into official battles.
- Build transport may reference identical sets in another frozen pool, provided the loader checks its hash and restores the exact frozen trainer shape before use. This reduces duplicated downloads without changing content hashes or weakening aggregate size budgets.
