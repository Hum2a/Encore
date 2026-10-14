# Encore Summit: Build Prompt Kit (S0-S13)

> Companion to `docs/summit-build-plan.md` (the plan; "§n" below means a section of it). Paste each prompt into your coding agent **in order**, and check that phase's **Acceptance criteria** before moving on. Every phase leaves the repo working and deployable, with Summit behind `catalog.summit` until S10.
> **Package manager:** npm workspaces. **Scripts:** `<domain>:<action>`. **Game ids:** `summit` (Red, Mt. Silver) first; later challenges are `summit-<id>`.
> **Launch = S0-S10.** S11-S13 are post-launch releases (v1.1, v1.2, v2).

---

## Global deliverables: EVERY phase must satisfy these

A phase is **not done** unless it ships all that apply:

1. **Invariants:**
   - `CLAUDE.md`/`AGENTS.md` rules hold: determinism (only `makeRng`; no `Math.random`/`Date.now` in `engine-core`, `game-*` or `battle-engine`), game-agnostic core (no game rules in `apps/*`), RLS forced on every table in the same change, no long dashes in shipped copy, tokens first, no Tailwind in `ui-kit`, and 44 px targets.
   - **The battle sim is never imported by `@encore/game-summit` module code** (only by the lazy battle worker).
2. **Tests:**
   - New logic has Vitest tests; engine and content changes update golden fixtures deliberately.
   - Schema changes ship a migration, `policies.sql` and a green `test:rls`.
   - User-visible behaviour gets Playwright at mobile and desktop sizes, with axe.
3. **Scripts:** every new capability has a documented root `summit:*` script that builds its dependencies first (the `kinship:catalogue` pattern).
4. **Docs:** update the package README, `docs/summit-build-plan.md` (tick its §17 checklist), ADRs, `docs/index.md` and a changeset in the same change. Run `rules:sync` after `AGENTS.md` edits.
5. **Versioning:** never mutate shipped generator, content or engine output. Changes get a new version plus re-pinned fixtures (§4.3).
6. **Phase done** = `npm run check && npm run test:ci && npm run build` green (or pre-existing failures documented, as the Kinship plan did), plus `rules:check`, `ignore:check` and `version:sync --check`.

---

## Phase S0: Decisions, ADRs, spec, agent rules (docs only)

**Prompt:**

```
Read docs/summit-build-plan.md fully (decisions in §1, rules §3, architecture §4, content §5, leaderboard §10,
touchpoints §20). Produce DOCS ONLY, no code:

1. docs/decisions/0024-pokemon-battle-family.md (use docs/decisions/template.md). Record: @pkmn/sim pinned engine
   in a lazy worker; worker is the only simulator and the GameModule is a pure reducer over worker TurnRecords;
   restored journals are re-simulated and voided on mismatch; the "fair day" invariant replaces solution
   uniqueness (solve/isUnique trivial, like Kinship); native buttons + keyboard input exception (like Glyph and
   Kinship); UTC day boundary; one difficulty ('medium') at launch; engine-upgrade policy (00:00 UTC, void in-progress,
   keep completed records); append-only frozen content versions; accepted integrity limits (§12); separate
   engine bundle budget (D9).
2. Addendum to docs/decisions/0003-own-generated-vs-mirror.md: product-owner exception allowing official
   Pokémon names, art and data for the Summit family only (dated 2026-10-13), plus a "not affiliated" notice.
   All other games keep 0003 unchanged.
3. AGENTS.md: amend the "IP & branding" section with the Summit exception, add a "Battle family (Summit)"
   invariants block (sim only in the battle worker, journals append-only, content versions frozen, no
   Math.random/Date.now in packages/battle-engine). Then run npm run rules:sync and rules:check.
4. encore-summit-spec.md at repo root (same style as encore-kinship/glyph specs): product rules §3, screens §8,
   score formula §10.1, boards §10.2, content model §5.1, launch content Appendix A.
5. docs/index.md links. A changeset (docs only).

Do NOT add packages or code.
```

**Acceptance criteria**

- ADR 0024 and the 0003 addendum exist; `AGENTS.md` changes are synced into every agent file; `rules:check` is green.
- The spec covers rules, screens, score, boards, the content model and Appendix A content. No code changes.

---

## Phase S1: `@encore/battle-engine` (sim wrapper, worker, determinism)

**Prompt:**

```
Create packages/battle-engine (@encore/battle-engine) per docs/summit-build-plan.md §4.1, §4.2, §4.3, §4.5, §20.
Game-agnostic: no Pokémon pool, trainer or Summit rules in this package.

- Dependencies: @pkmn/sim pinned EXACTLY (0.10.11 or the latest at time of build; record it as ENGINE_VERSION),
  @smogon/calc pinned exactly (optional, see AI spike), @pkmn/img for later asset tooling (devDependency only).
- src/seed.ts: showdownSeedFrom(rng: Rng): [n,n,n,n] via rng.int(0,65535) x4; aiSeedFrom(rng). Uses
  @encore/engine-core makeRng forks only.
- src/format.ts: buildFormat(ruleset, modifiers) -> 'gen3customgame' + '@@@Rule,...' string; supported rulesets
  gen1..gen9 singles; modifiers registry (levelOverride, itemClause, sleepClause, speciesClause, inverse,
  startingWeather) mapped to Showdown rules or BattleRuntime options. Unknown modifier = throw.
- src/runtime.ts: class BattleRuntime({format, seed, p1:{name, team, lead}, p2:{name, team, ai:{profile, params, seed}}}).
  Methods: initial(), choose(action), replay(actions, expectedHashes?), state(), destroy(). Wraps @pkmn/sim
  Battle; drives the p2 AI after every p1 choice until p1 has a request again (forced switches, double faints).
  Turn cap 500 -> tie. Returns {state: Snapshot, protocol: string[], record: {action, logHash, outcome}}.
- src/protocol.ts: typed parser for Showdown protocol lines (handle |split| blocks, strip |t:| timestamp lines).
- src/snapshot.ts: compact Snapshot {p:[...6], r:[...6], pa, ra, turn, outcome, needSwitch, canSwitch, switches,
  moves with pp/disabled/type/category/power/accuracy}. JSON-serialisable.
- src/hash.ts: logHash = cyrb53 over protocol lines without |t:| (engine-core cyrb53).
- src/ai/: registry + 'random' profile + 'greedy' profile per §2.5/§4.6 (KO-first with accuracy tie-break,
  expected damage = mid-roll x accuracy, 12% random status move if no super-effective damaging move,
  forced-switch scoring, never voluntary switch). Damage via @smogon/calc gen-aware adapter; ALSO prototype
  the sim's own formula behind the same interface and keep whichever is smaller and passes parity tests
  (document the result in the README). The AI must never consume battle PRNG.
- src/worker.ts + src/client.ts: versioned RPC {id, type:init|choose|replay|dispose, v:1}; error codes
  illegal_choice, replay_rejected, engine_crash, timeout (30 s watchdog in client), version_mismatch.
- build/stub-data.ts + build/vite-plugin.ts (summitEngineStub): onLoad hook replacing @pkmn/sim
  data/learnsets.mjs, data/mods/*/learnsets.mjs, data/legality.mjs, data/text/*.mjs with stubs. The Learnsets stub
  MUST be a Proxy returning {learnset:{}} per key (plain {} crashes). Export also an esbuild variant for scripts.
- Wire: root tsconfig references, vitest projects, eslint deterministicNoRandom (add packages/battle-engine,
  exclude build/ and scripts/), apps/web/vite.config.ts alias + worker {format:'es', plugins:()=>[summitEngineStub()]}
  + worker chunk name battle-engine-[hash].js; scripts/size.mjs skips battle-engine-*.js from the 2200 KB budget and
  enforces its own 2.6 MB raw / 600 KB gzip budget (print both).

Tests (Vitest):
- Determinism: same setup + actions => identical hashes; different seed => different.
- Replay equals live, for 20 scripted battles (fixtures in src/__fixtures__ with pinned hashes).
- Differential: a stubbed esbuild bundle vs the full @pkmn/sim on 200 seeded random-legal battles => identical logs.
- Illegal choices rejected without corrupting state; turn cap -> tie; forced switch loop; double faint.
- Greedy AI crafted-state tests for every rule; AI RNG isolation (AI decisions don't change battle RNG sequence).
- A dev-only timing script (summit:engine:bench) printing init + per-turn ms.

README: API, worker protocol, stub plugin rationale, measured sizes, engine-upgrade policy.
```

**Acceptance criteria**

- `@encore/battle-engine` builds; all determinism, replay, differential and AI tests pass; the lint rule covers the package.
- The web build emits `battle-engine-*.js` within its own budget, and the main budget still passes. Sizes are printed by `size`.
- Nothing in `apps/web` imports the sim outside the worker entry.

---

## Phase S2: Content system and launch content v1

**Prompt:**

```
Create packages/game-summit (@encore/game-summit) content layer per docs/summit-build-plan.md §5 and Appendix A.
No GameModule yet.

- content/ (authored): pools/gen3-classic.txt (Appendix A.2), trainers/red.ts + red.txt (A.1),
  locations/mt-silver.ts (A.3), challenges/red-mt-silver.ts (A.3), text/ (descriptions per A.4 for every
  ability, item and move used in v1, Encore voice, Gen 3 behaviour, ASCII hyphens only).
- src/registry/: typed registries + zod schemas for Ruleset (gen1..gen9: format id, category split rule,
  type chart source, sprite gen), Pool, Trainer (lead policy fixed|random-seeded|ai-counter, ai {profile, params},
  lines), Location (stage id, palette, overlays), Challenge (trainer, location, pool@version, teamStrategy,
  level, teamSize, modifiers, schedule), Schedule resolver (pure date -> active challenges), TeamStrategy
  registry (random-n implemented; role-balanced, draft, themed, fixed declared with TODO + tests skipped).
- scripts/summit-content.mjs (root script summit:content): parse Showdown export text (support '# key: value'
  headers and per-set '# tags: ... | weight: n' comments); validate legality with the FULL @pkmn/sim TeamValidator
  for the ruleset (Node only); compute stats/BST; require a text description for every species/ability/item/move;
  COVERAGE GATE: fail if any ability/item/move lacks an entry in packages/game-summit/src/mechanics-coverage.json
  (filled in S5 as fixtures land; seed it now with every v1 id marked pending and make pending a warning until
  S5, then an error);
  FREEZE: write src/generated/<kind>-<id>-v<N>.json; refuse to overwrite an existing version with different
  content (new version required); emit content-changelog.md lines.
  If the validator flags an Appendix A move as illegal in Gen 3, replace it with the nearest legal same-role move,
  and record it in content-changelog.md.
- scripts/summit-import.mjs (root summit:import): read the Pokémon Trainer Tournament Simulator's
  GymLeaderTeams.json + GymLeaderPokemon.txt (paths as args), output DRAFT trainer files into
  content/trainers/_drafts/ with every illegal-for-ruleset item/move/ability listed in a header comment.
  Never publish drafts automatically.
- src/index.ts exports registries + generated content loaders (no sim import).

Tests: parser round-trips Appendix A; validator errors are readable; freeze immutability; coverage gate behaviour;
schedule resolver; random-n strategy determinism via makeRng; every pool set has 4 moves and description text.
```

**Acceptance criteria**

- `npm run summit:content` produces frozen v1 JSON for the pool, Red, Mt. Silver and the `summit` challenge, with legality validated.
- Re-running with unchanged sources is a no-op. Changing a set fails until the version is bumped.
- `summit:import` writes drafts with illegal items flagged. The tests pass.

---

## Phase S3: Sprite and asset pipeline

**Prompt:**

```
Implement docs/summit-build-plan.md §6.

- scripts/summit-assets.mjs (root summit:assets): read compiled content (all species in pools + trainers), resolve
  Showdown sprite paths with @pkmn/img for styles gen3, gen3-back, gen3-shiny, gen3-back-shiny (optional flags:
  --styles gen3frlg,gen3rs,gen5ani,ani), trainer sprites (trainers/<id>-gen3 or closest), itemicons, types,
  categories. Download from https://play.pokemonshowdown.com/sprites/ with fallback chain requested style ->
  gen3 -> gen5 -> dex -> PokeAPI generation-iii/firered-leafgreen. Only download missing files; retry 3x; fail
  loudly naming the species on 404 after fallbacks.
- Output apps/web/public/summit/sprites/<style>/<id>.png and sprites-manifest.json {id: {style: {path, w, h,
  sha256, fallbackFrom?}}}. Commit both.
- apps/web/public/_headers: /summit/sprites/* immutable 1 year.
- packages/game-summit/src/sprites.ts: spriteFor(id, {style, back, shiny}) reading the manifest, with typed misses.
- The content compiler (S2) now also fails if a species/trainer has no manifest entry for the default style.
- Credits text constant for About/Terms (Showdown sprite credit; @pkmn/img, @pkmn/sim, @smogon/calc MIT notices).

Note: this script must run on a developer machine with normal internet access.
```

**Acceptance criteria**

- The manifest covers 100% of v1 species (front and back, normal and shiny) plus Red's trainer sprite, type and category icons.
- `summit:content` fails if a sprite is missing. Assets are served with immutable caching. The JS budget is unaffected.

---

## Phase S4: `@encore/game-summit` module (generate, journal, score; no UI)

**Prompt:**

```
Implement the Summit GameModule per docs/summit-build-plan.md §3, §4.3, §4.4, §10.1, §20. NO sim import here.

- src/types.ts: Puzzle {version, challengeId, contentVersion, rulesetId, modifiers, engineVersion, teamSetIds[6],
  defaultLead, battleSeed[4], aiSeed}, PlayState {puzzle, phase:'lead'|'battle'|'over', lead, turns: TurnRecord[],
  outcome:null|'won'|'lost'|'draw'|'void', forfeited}, Move union (lead, start, turn, forfeit, void), TurnRecord.
- src/generate.ts: pure generate via makeRng forks (team, battle, ai); team strategy from the challenge; static
  fair-day checks in src/balance.ts with retrySeed retries (cap 32, then accept best-scoring attempt, deterministic).
- src/encode.ts: strict encode/decode 'S1|challenge|contentV|ids|lead|seed x4|aiSeed'; reject unknown versions.
- src/summit-module.ts: createSummitModule(challenge) -> GameModule (id from challenge, difficulties ['medium'],
  solve/isUnique trivial on valid puzzles, gradeDifficulty from balance score, init/applyMove reducer enforcing
  phases, isSolved/isFailed, hint null). Export summitGameModule for the flagship 'summit'.
- src/journal.ts: toJournal(state), validateJournalShape (bounds, 10k cap), isPrefix(a,b), mergeJournals(local,
  server) per §11 (completed > in-progress; prefix extension wins; divergent -> server, local void).
- src/score.ts: battleScore(result) per §10.1 (score_v = 1) + breakdown; boundsCheck(result) shared with the API.
- src/share.ts: won/lost/draw/forfeit/void variants, spoiler-free, includes score + link; no species names.
- src/stats.ts: day streak, win streak, histogram of Pokémon left, score history helpers.
- scripts/summit-catalogue.mjs (root summit:catalogue): apps/web/public/catalogues/summit-v1.json with 100
  curated practice tokens summit-cat-v1-medium-NNNN (Kinship script pattern).
- Register in apps/web/src/workers/generate.worker.ts modules (generation only).

Tests: generate goldens (pinned ids/lead/seeds for 10 dates), 5k-seed determinism + distribution sanity, balance
checks with crafted teams, encode/decode round-trip + rejection, reducer phase legality, journal merge matrix,
score table tests (incl. the §10.1 example = 736) + bounds rejection, share variants contain no species names.
```

**Acceptance criteria**

- `generate` is pure and pinned. The reducer, journal, score and share are fully tested.
- The generate worker produces Summit puzzles, and the main bundle doesn't grow by more than about 80 KB.
- The catalogue JSON is written.

---

## Phase S5: Protocol phrasebook, mechanics fixtures, fuzz

**Prompt:**

```
Implement docs/summit-build-plan.md §4.7, §15, Appendix A "Mechanics this content adds", §14 fuzz.

- packages/game-summit/src/text/translate.ts: protocol lines -> MessageEvent {kind: msg|quiet|turn|switch|faint|
  end, text, snapshotDelta}. Own phrasebook, Encore voice, "Red's <Pokémon>" for the opponent, exact HP for player
  and percentage for opponent. Cover every Gen 3 line kind listed in §4.7 and the Appendix A mechanics.
  Unknown kinds -> generic line + onUnknown callback (telemetry hook).
- Mechanics fixtures: for EVERY entry in mechanics-coverage.json build a scripted battle fixture in
  packages/battle-engine/src/__fixtures__/mechanics/ asserting protocol output AND translated text (e.g. Levitate
  immunity, Volt Absorb heal, Flash Fire, Intimidate, Sand Stream chip, Choice Band lock, Spikes + Rapid Spin,
  Roar drag, Pursuit on switch, Focus Punch fail, Fake Out first turn, Protect, Substitute, Haze, Reflect/Light
  Screen, Trace, Explosion draw, Rest+Chesto, Struggle, Light Ball Gen 3, Sitrus 30 HP, sleep/freeze/para
  rules). Mark each covered; flip the S2 coverage gate pending->error.
- scripts/summit-fuzz.mjs (root summit:fuzz -- --battles 10000): random teams from the pool vs Red, random-legal
  and greedy player bots; assert no throws, ends within cap, HP in range, one outcome, ZERO unknown protocol kinds;
  CI runs a 500-battle sample, nightly the full run (add to the existing CI workflow schedule).
```

**Acceptance criteria**

- 100% of the coverage list has passing fixtures, and the gate is an error again.
- `summit:fuzz` on 10k battles shows zero crashes and zero unknown protocol kinds. The CI sample runs in under 2 minutes.

---

## Phase S6: Web foundation: battle client hook, skin system, fixtures gallery

**Prompt:**

```
Implement docs/summit-build-plan.md §7 and the client plumbing. Folder: apps/web/src/games/summit/.

- use-battle.ts: useBattle(puzzle, playState, onMove) owning the BattleClient worker (lazy import, prefetch
  helper prefetchSummitEngine()), init/choose/replay, restore flow (replay saved journal -> verified state or
  dispatch {type:'void', reason}), busy state (>300 ms shows Waiting), error handling (reload battle; 3 failures
  -> report link), dispose on unmount; message queue (useMessageQueue) with text speed, auto-advance, skip,
  reduced motion; navigator.locks per (gameId,date) for official battles (read-only fallback).
- Slot components (pure, props only): Stage, Sprite (pixelated, manifest sizes), HpBox, PartyPips, TextBox,
  MoveMenu, MoveInfo, SwitchSheet, ResultSheet, TeamCard, TrainerCard, LeaderboardRow, ReplayScrubber.
- skins/encore/tokens.css (all --summit-* variables incl. own 18-type palette) + skins registry (encore only now,
  structure ready for gba-classic and gen5-animated); location stage for mt-silver (layered SVG, snow overlay
  respecting reduced motion).
- Prefs: summitPrefsSchema in apps/web/src/lib/game-prefs.ts (textSpeed fast|normal, autoAdvance, animations,
  damageRanges default true, sound, haptics, skin) with load/save helpers.
- Fixtures gallery route /summit/dev/fixtures, dev-mode only (same guard style as isStubAllowed / useDevTools),
  rendering every UI state from recorded snapshots (lead pick, each status, crit, super effective, immune,
  forced switch, Struggle, win/loss/draw/void, long names, all 18 types) for every skin.
- e2e/visual.spec.ts: snapshot every fixture x skin at mobile + desktop.
```

**Acceptance criteria**

- The fixtures gallery renders every state with no battle running. Visual baselines are committed.
- `useBattle` restore, void and lock behaviour is unit-tested with a mocked worker. No Tailwind in `ui-kit`; tokens only.

---

## Phase S7: Gameplay UI (launch screens)

**Prompt:**

```
Build the launch UI per docs/summit-build-plan.md §8 using S6 slots. Board entry apps/web/src/games/summit/
summit-board.tsx implementing GameBoardProps (apps/web/src/games/registry.ts).

- Summit hub (/summit landing state): today's challenge card (Red, Mt. Silver, sprite), countdown to 00:00 UTC
  shown in local time, status (not started / in progress / won / lost), links to leaderboard, archive calendar,
  practice, how to play. Prefetch engine on card hover/focus.
- Pre-battle: six TeamCards (types with labels, item + ability descriptions, stats, moves with type/category/
  power/accuracy/PP), Set as lead, Red's full sets, speed check strip (who outspeeds whom), Start battle,
  Practice today's six.
- Battle: Stage + HpBoxes + PartyPips + TextBox; 2x2 MoveMenu; MoveInfo with effectiveness label and expected
  damage range % (computed in the worker, pref-gated); POKéMON SwitchSheet (forced: no cancel); Give up confirm
  (daily: counts as a loss; practice: nothing recorded); collapsible log with turn + counts; Struggle state.
- Keyboard: arrows/Enter/Space in menus, S opens switch, Esc closes sheets, Enter advances text. aria-live polite
  text box (assertive for faints/result), text HP, focus management, 44 px targets, encore-focus-ring.
- ResultSheet: outcome, two six-tile rows, left, turns, Battle Score with breakdown, streaks, Share (copy text),
  View replay (local ReplayScrubber from journal: play/pause/speed/scrub), Practice today's six. Percentile and
  rank slots render empty until S9.
- Settings sheet (summit-settings.tsx) and INTROS.summit in game-intros.tsx with a SummitDiagram.
- Register: modules, ensureGamesRegistered, loadGameBoard, PLAYER_CATALOG entry (family 'pokemon-battle',
  status 'beta', betaFlag 'catalog.summit'), CatalogFamily union, isGridLogicGame excludes summit ids,
  BETA_FLAGS entry, home section + lede.
```

**Acceptance criteria**

- A beta tester can play a full daily, practice and replay locally. Keyboard-only play works. axe passes on mobile and desktop.
- The engine loads lazily (not in the main chunk). All copy passes `lint:dashes`.

---

## Phase S8: Platform integration (host, plays, archive, sync, analytics)

**Prompt:**

```
Integrate Summit with the Encore platform per docs/summit-build-plan.md §11, §16, §20.

- FIRST refactor apps/web/src/routes/game-host.tsx: extract a GameHostAdapter interface (restore/validate,
  result model, share text, move/hint counters, next navigation, practice routes) and move existing Kinship and
  Glyph branches into adapters with NO behaviour change (existing e2e must stay green). Then add the Summit
  adapter: worker-verified restore, won/lost/draw/void results, share, moves = turns, hints = coach (0 now),
  practice-today route (practiceSeed(game, `${date}:${uuid}`) with today's team), random practice, catalogue.
- Plays: start on Start battle; complete on win; fail on loss/draw/forfeit (resets current_streak, ADR 0020
  precedent); void never posts a result. Send the battle payload (S9 consumes it; tolerate absence until then).
- Archive: archive-list.tsx caps Summit at yesterday; host rejects mode=archive&date=today for Summit ids;
  calendar view with W/L marks and resume link for unfinished.
- Progress sync: apply mergeJournals for Summit keys in lib/progress-sync.ts; guest claim includes in-progress journal.
- Day boundary: battles keep their start date; next daily available at 00:00 UTC.
- Analytics via track(): summit_engine_loaded {ms}, summit_lead_set, summit_battle_start {mode, lead},
  summit_battle_end {outcome, turns, left, score, forfeit, switches}, summit_replay_viewed,
  summit_replay_rejected, summit_worker_error {code}, battle_unknown_protocol {kind} (deduped).
- Daily override read path: GET /v1/puzzles/:game override for Summit ids (Glyph pattern, 404 -> generate).
- Stale chunk recovery wraps the worker import; privacy page lists new storage keys + lock; terms/about notices.
- e2e/game-summit.spec.ts (mobile + desktop, page.clock pinned UTC): scripted win and loss, reload mid-battle
  resumes exactly, forced switch, give up, practice not recorded, archive past date ok and today blocked, two
  tabs -> lock message, stale save -> void notice, offline after engine load.
```

**Acceptance criteria**

- The adapter refactor leaves every existing game's e2e green.
- Summit plays record correctly: streaks reset on loss and archive plays don't touch them. Sync merge and claim are tested.
- The full Summit e2e passes on both viewports.

---

## Phase S9: Leaderboard

**Prompt:**

```
Implement docs/summit-build-plan.md §10 completely.

- DB (packages/db): schema/summit.ts battle_results + battle_daily_stats; schema/leaderboard.ts
  leaderboard_battle_daily (PK game_id,date,user_id; rank index game_id,date,score desc,turns,completed_at) and
  leaderboard_battle_season (game_id, month, user_id, points, days_played, wins). Migration
  0016_summit_battle.sql via npm run db:generate. policies.sql in the SAME change: ENABLE + FORCE RLS on all four;
  battle_results own-row insert/select (WITH CHECK session_id = app.current_session); leaderboard tables mirror
  leaderboard_daily (public select only for opted-in, non-hidden profiles; writes for self); battle_daily_stats
  public select, writes only within completion transaction path. Extend db-rls-check tests. Update
  packages/db/README.md + .cursor/rules/encore-db.mdc.
- Contracts (@encore/shared): battle payload on completePlayRequestSchema + failPlayBodySchema; boards
  battle_daily | battle_season | battle_alltime added to leaderboardBoardSchema; optional entry fields score,
  turns, left, hpPermille, redKos, outcome, wins, daysPlayed, seasonPoints, avgScore, bestScore; month on response;
  Summit stats + replay DTOs; contract tests.
- API: publishBattleResult in services/leaderboard.ts, called from BOTH completePlay and failPlay
  (services/plays.ts). Server recomputes score with @encore/game-summit score.ts + boundsCheck (never trusts a
  client score); writes battle_results for all modes; leaderboard rows only for first official daily by signed-in
  opted-in users; season rollup + daily stats in the same transaction; MIN_ELAPSED_MS applies. List queries for the
  three boards in the existing GET /v1/leaderboard/:game and /me handlers (scope global|friends via friendships).
  New routes/summit.ts: GET /v1/summit/:game/stats/:date (gated until the caller finished or date closed),
  GET /v1/summit/:game/replay/:playId (closed dates, opted-in entries only). Rate limits; docs/cloudflare-rate-limits.md.
  Admin hide entry with audit leaderboard.battle.hide.
- Web: leaderboard.tsx battle board family when game is a Summit id: tabs Today | Season | Streaks | All-time,
  scope Everyone | Friends, date picker, month picker, pinned own row with Top N%, LeaderboardRow (rank, name,
  six pips, turns, score; mobile shows turns in expandable detail), tap -> score breakdown + View replay (closed
  dates), score distribution chart above Today (buckets of 50), empty state "Be the first to beat Red today".
  ResultSheet now shows percentile + rank.
- Tests: score server/client parity, bounds rejection, first-attempt-only, losses ranked below wins, friends
  scope, opted-out hidden, RLS (cross-tenant deny, own-row writes), e2e/leaderboard-summit.spec.ts.
```

**Acceptance criteria**

- Migration plus RLS ship together and `test:rls` is green. Wins and losses both rank correctly. The score is computed on the server.
- All four tabs work for both scopes. Replays open only for closed dates. Guests see the percentile but no ranked row.

---

## Phase S10: Balance, QA hardening, launch

**Prompt:**

```
Finish launch per docs/summit-build-plan.md §13, §14, §17 P5-P6.

- scripts/summit-balance.mjs (root summit:balance -- --days 90 --battles 200): for each date simulate the greedy
  player bot and a "competent" player bot (port the heuristic player from the Pokémon Trainer Tournament Simulator
  sim/examples/Simulation-test-1.ts into packages/battle-engine/src/ai/heuristic.ts: matchup scoring, switch
  threshold, setup at full HP, status logic; replace fs.readFileSync with imported JSON, prng.sample with the
  seeded AI rng, drop Dynamax/Tera for Gen 3). Output CSV + PNG (win rate per date, distribution, outliers).
  CI gate: fail if >5% of next-90 dates have competent-bot win rate <15% or >85% (thresholds configurable).
  Tune balance.ts static checks until the gate passes; if impossible, implement the pre-validated daily index
  fallback (§4.3) and record the decision in ADR 0024.
- Cross-browser determinism: Playwright runs 20 pinned journals in Chromium, WebKit, Firefox workers and Node;
  hashes must match.
- Perf on a real mid-range Android: engine ready <= 1.5 s after route (prefetch), turn <= 50 ms, 60 fps animations,
  100-turn replay <= 500 ms. Record results in the battle-engine README.
- Release gates: npm run check, test:ci, build, rules:check, ignore:check, version:sync --check; fix or document
  pre-existing failures.
- Launch: whats-new.json entry, OG image + meta for /summit, staging beta smoke (guest daily, archive, practice,
  signed-in sync, leaderboard), production beta (catalog.summit) and a written 2-week watch list (win rate, worker
  errors, unknown protocol, replay rejects). Then flip PLAYER_CATALOG status to 'live' and BETA_FLAGS status to
  'public' in a separate small PR.
```

**Acceptance criteria**

- The balance gate passes for the next 90 days and the report is committed. Determinism matches across browsers. Perf targets are met or documented.
- Summit is live in beta on production, then public after the watch period.

---

## Phase S11: v1.1 release

**Prompt:**

```
Implement the v1.1 items from docs/summit-build-plan.md §9 (#4, #5, #8, #9, #20, #21, #23, #25, #27) and the admin
preview/override from §11. Each item behind its own small PR with tests.

- Shareable replay links /summit/replay/<encoded puzzle+journal> (base64url, versioned, size-capped; today's
  official replays refuse until the date closes).
- Battle report from battle-engine src/analysis.ts: MVP, damage dealt/taken per Pokémon, KOs, crits, misses,
  luck meter (observed vs expected crits/misses/secondary effects), shown from ResultSheet and replays.
- Undo turn in practice only (re-simulate journal minus last action; never in daily/archive; reducer enforces).
- Sandbox / Free battle: pick any 6 from any published pool vs any published trainer, lead and modifiers; never
  recorded; Premium gate via existing entitlement (ADR 0016), open when billing is off.
- Hall of Fame: win animation + personal gallery of winning teams (local + synced play history).
- Share card image: canvas render (sprites, result, score) via the existing share flow; text grid kept.
- Challenge a friend: link to an archive date with the sender's score to beat (no server storage).
- Today's battle stats panel (post-finish): win rate, lead popularity and per-lead win rate, average turns,
  distribution (from /v1/summit/:game/stats/:date).
- Own SFX via game-sfx and optional haptics (Vibration API), both pref-gated.
- /admin/summit: next-30-days preview with balance score + simulated win rate; daily override
  (summit_daily_overrides migration + RLS + test:rls + admin_audit; served through GET /v1/puzzles/:game);
  leaderboard moderation.
```

**Acceptance criteria**

- Each feature has unit tests and e2e. Undo can't be reached in daily or archive (tested at the reducer and in the UI).
- The override follows the Glyph rules: in-progress saves are never replaced, and every change is audited.

---

## Phase S12: v1.2 release (roster and modes)

**Prompt:**

```
Implement v1.2 from docs/summit-build-plan.md §9 (#11-#14, #22, #28, #29) and §5 expansion.

- Trainer roster: curate 4+ trainers from summit:import drafts into published content (Gen 3 legal, own lines,
  sprites via summit:assets, location per trainer). Each challenge = createSummitModule(challenge) with id
  summit-<id>; registry/catalog/leaderboard/intro auto-generated from the challenge registry. Schedule:
  trainer-of-the-week alongside the Red daily. Smarter trainers use the 'heuristic' AI profile with params.
- Team strategies: implement role-balanced, draft (offer 12, player picks 6; draft choice recorded in journal
  as a pre-battle action), themed (monotype / single-generation days).
- Weekly twist challenges using modifiers: inverse, Little Cup (level 5 pool), monotype, random sets,
  starting weather. Each is a challenge file; fixtures for any new mechanics (coverage gate).
- Coach: pre-battle lead suggestion with reasons (static matchup analysis); counts as hintsUsed; -25 score and
  an icon on the leaderboard (score_v bump if formula changes; keep boards per score_v).
- Badges/achievements (migration + RLS): first win, flawless, speedrun (<= 8 turns), no-switch win, comeback,
  streak milestones, beat every trainer; badge case on the hub.
- Skins: gba-classic and gen5-animated (gen5ani sprites via summit:assets --styles), skin setting; visual
  snapshots per skin. Cosmetic shiny day (deterministic per date, visual only).
```

**Acceptance criteria**

- Adding a new trainer challenge needs only content files plus `summit:content` and `summit:assets`. A test proves no app code changes are required.
- Every new challenge passes the balance gate. Badges sync for signed-in users with RLS enforced.

---

## Phase S13: v2 release

**Prompt:**

```
Implement v2 from docs/summit-build-plan.md §9 (#10, #15-#17, #24) and §12.

- Gauntlet: Elite Four + champion sequence as one challenge with HP/PP carry-over (multi-battle journal), weekly,
  own leaderboard (board variant or score_v), resume between battles.
- Difficulty tiers: open D6 - easy (random/greedy-lite), medium (greedy), hard (heuristic) per challenge; separate
  dailies/streaks per difficulty as Encore already supports; update UI difficulty selector.
- New generations: a Gen 1 Kanto challenge (gen1 ruleset: no abilities/items, Gen 1 mechanics fixtures) and a Gen 4
  Sinnoh challenge (per-move physical/special split); pools, sprites (gen1/gen4 styles), mechanics coverage.
- Custom set builder in the sandbox, validated by loading legality data on demand (separate lazy chunk, own budget).
- Dex/collection: species used, won with, MVP counts; personal usage stats.
- Optional server verification (D10): re-simulate leaderboard entries' journals in the API Worker (requires paid
  Workers plan); flag mismatches for moderation instead of auto-removing.
```

**Acceptance criteria**

- Each generation's mechanics coverage is 100%. Difficulty tiers keep separate dailies, streaks and boards.
- Server verification, if enabled, reports mismatches to moderation, and its cost is within budget.

---

**Rule of thumb:** adding Pokémon, trainers, locations or challenges should only ever touch `packages/game-summit/content/` plus the compiler and asset scripts. If it needs app code, the content model is incomplete: fix the model, not the challenge.
