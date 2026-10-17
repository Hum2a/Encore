# @encore/game-summit

Summit's game package: authored Pokémon pools, trainers, locations and challenges, the offline compiler that validates and freezes them, browser-safe registries over the frozen snapshots, and the `GameModule` (generate, fair-day balance, encode, reducer, journal, score, share, stats). Nothing here simulates a battle: the module is a pure reducer over records produced by the lazy battle worker.

## Import boundary

| Entry                       | Use from                                   | Imports the simulator?                |
| --------------------------- | ------------------------------------------ | ------------------------------------- |
| `@encore/game-summit`       | module code, web registry, generate worker | **Never** (lint plus boundary test)   |
| `@encore/game-summit/node`  | Node scripts and tests only                | Yes: the full `@pkmn/sim` (learnsets) |
| `@encore/game-summit/admin` | the API (`/admin/summit`)                  | Never; carries the per-date win rates |

The browser entry exports the zod schemas and types, the sprite resolver and credits, the ruleset registry (gen1 to gen9), the schedule resolver, the team strategy registry, `summitContent` (frozen content loaders), `summitText` (descriptions), `toBattleSet`, the Gen 3+ stat formula and everything in the game module section below. `src/node` holds the content compiler driver, the full-simulator dex/`TeamValidator` adapter and the trainer importer. ESLint forbids `@pkmn/sim` and `src/node` imports anywhere else in the package.

## Layout

```
content/                      authored source (edit these)
  pools/<id>.txt              Showdown export sets; header "# id: <id> | ruleset: gen3 | version: N"
  trainers/<id>.ts + .txt     trainer metadata + Showdown export team
  trainers/_drafts/           summit:import output; never compiled or published
  locations/<id>.ts           stage id, palette tokens, weather overlays
  challenges/<file>.ts        trainer@v + location@v + pool@v + strategy + level + modifiers + schedule
  text/<ruleset>/*.ts         our own species/ability/item/move descriptions (Encore voice)
content-changelog.md          one line per frozen version (plus manual notes)
src/generated/                written by summit:content; do not edit
  <kind>-<id>-v<N>.json       frozen, immutable versions
  text-<ruleset>.json         descriptions used by frozen content (display only, regenerated)
  index.ts                    static imports of the above
src/mechanics-coverage.json   coverage gate: every ability/item/move -> pending | covered
```

## Authoring format

Sets are pasted from the Showdown teambuilder (or the trainer simulator's `GymLeaderPokemon.txt`). Summit adds optional comments:

```
# id: gen3-classic | ruleset: gen3 | version: 1

# tags: physical, setup | weight: 2
Gyarados @ Leftovers
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Earthquake
- Double-Edge
- Hydro Pump
```

- The first comment-only block is the file header. A comment directly above a set is that set's metadata: `id` (defaults to the species slug; needed when a species appears twice), `tags` (used by later team strategies) and `weight` (relative pick weight for `random-n`, default 1).
- `##` lines are free-form notes and are ignored.
- Level defaults to 100, IVs to 31 and EVs to 0. Every set needs an `Ability:` line, a nature and 1 to 4 moves (all launch sets have 4).
- Challenge references are pinned (`red@1`, `gen3-classic@1`) so recompiling never silently picks up a new version.

## `npm run summit:content`

Builds its dependencies, then for every source:

1. Parses the export text (readable `file:line` errors).
2. Validates legality with the **full** `@pkmn/sim` `TeamValidator` for the ruleset (`gen3customgame@@@Obtainable`: species generation, learnable moves including egg/tutor combinations, abilities, items, EV limits). Errors read like `content/pools/gen3-classic.txt:12 Gyarados: Gyarados's item Choice Scarf does not exist in Gen 3.`
3. Compiles each set: types, base stats, BST, final stats (Gen 3+ formula, checked against the simulator in tests), and moves with ruleset category (Gen 1-3 split by type), power, accuracy, max PP with PP Ups and priority.
4. Requires our own description for every species, ability, item and move used by any frozen content.
5. **Coverage gate:** every ability, item and move needs an entry in `src/mechanics-coverage.json`. A missing entry is always an error, and since S5 (`pendingSeverity: "error"`) so is `pending`: new content needs a mechanics fixture (see Battle text below) before it can be frozen.
6. **Freeze:** writes `src/generated/<kind>-<id>-v<N>.json` for new versions only. An existing version with identical content is a no-op; different content is refused with "bump the version". Nothing is written if any error occurs.
7. Appends a line per new version to `content-changelog.md` (with added, removed and changed set ids against the previous version).

Flags: `--check` (CI: fail if anything would change, write nothing), `--seed-coverage` (add new ids as `pending`), `--date=YYYY-MM-DD` (changelog date).

The compiler output shape is part of the frozen content. If the compiler starts emitting a new field, existing versions keep their old shape; publish new versions to pick it up.

Agents adding sets should follow [docs/summit/generate-sets.md](../../docs/summit/generate-sets.md). Agents adding a trainer or a challenge should follow [docs/summit/new-trainer.md](../../docs/summit/new-trainer.md). The checklist below is the same pipeline.

## Pool authoring checklist (admin draft to live)

1. Draft in `/admin/summit` (append sets or paste a full pool) or edit `content/pools/<id>.txt` directly.
2. Bump the header `version` above the latest frozen pool of that id.
3. Run **Gap report** in admin, or `npm run summit:pool-scaffold -- path/to/draft.txt`, and fill missing Encore text under `content/text/<ruleset>/`.
4. Prefer sets whose abilities, items and moves are already `covered` in `src/mechanics-coverage.json` (otherwise add battle-engine fixtures).
5. `npm run summit:assets` (mirrors sprites for new species).
6. `npm run summit:content` (use `-- --seed-coverage` only when intentionally adding pending coverage keys, then finish fixtures).
7. Point challenges at the new pool version: new challenge source file with the same `id`, bumped `version`, and a later `schedule.from`.
8. `npm run summit:daily-index -- --challenge <id>` and `npm run summit:balance -- --challenge <id>` for affected challenges.
9. Optional Gen 3 sandbox: `npm run summit:legality` when custom-set builder species should expand.

Staff can browse frozen sets on `/admin/pokemon`. Drafts never auto-publish (ADR 0024).

## How to add things

| Task                    | Steps                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a Pokémon to a pool | Follow the **Pool authoring checklist** above (admin draft or `content/pools/<pool>.txt`, bump `version`, text, assets, content, challenge cut-over, daily-index, balance).                                                                                                                                                                                                                  |
| Add a trainer           | Add `content/trainers/<id>.ts` and `<id>.txt` (`id` must match the file name), add descriptions, run `summit:assets` (trainer sprite), then `summit:content`.                                                                                                                                                                                                                                |
| Add a location          | Add `content/locations/<id>.ts` with a stage id the web shell already draws (`snow-peak`, `cave`, `arena`, `sea`, `meadow`; a test fails on an unknown one), palette and overlays (`snowfall`, `fog`).                                                                                                                                                                                       |
| Add a challenge         | Add `content/challenges/<file>.ts` with id `summit-<name>` and pinned references, run `summit:assets` and `summit:content`, then `summit:daily-index -- --challenge summit-<name>` and `summit:balance -- --challenge summit-<name>`. No app code: the catalog, lazy module, generate worker, intro, hub list and leaderboard come from `src/generated/challenges.json`.                     |
| Change anything frozen  | Never edit a frozen version. Bump `version` in the source, and for challenges give the new version a later `schedule.from`: the resolver picks the highest live version on each date, so old archive dates keep the old version.                                                                                                                                                             |
| New generation          | The ruleset already exists (`gen1`-`gen9`); add a pool and `content/text/<ruleset>/`, mirror its sprite style with `summit:assets`, and add mechanics fixtures for its prefixed coverage keys (see v2 below). Gen 1-2 stats use DVs and stat experience.                                                                                                                                     |
| Import trainers         | `npm run summit:import -- "<path>/GymLeaderTeams.json" "<path>/GymLeaderPokemon.txt" --ruleset gen3` writes one draft per trainer to `content/trainers/_drafts/` (skips existing drafts unless `--force`, `--out=<dir>` to write elsewhere). Each draft lists every illegal species, item, ability, move and other validator issue in its header. Drafts are never compiled; curate by hand. |

## Registries

- **Rulesets** (`getRuleset('gen3')`): format id, validator format, category split, type chart source and default sprite style.
- **Schedule** (`activeChallenges(date, challenges)`, `summitContent.challengesOn(date)`): pure UTC-date resolution of `daily`, `weekly` and `dates` schedules, one version per challenge id.
- **Team strategies** (`pickTeam(rng, pool, config)`): `random-n` is implemented (weighted, species clause, randomness only from the passed `makeRng` fork). `role-balanced`, `draft`, `themed` and `fixed` are declared with schemas and throw until v1.2; their tests are `todo`.
- **Content** (`summitContent.get('pool', 'gen3-classic@1')`, `.latest`, `.list`, `.challengeOn`): frozen snapshots get a cheap shape check on first use. The full zod schemas run in the compiler and in tests, so zod stays out of browser bundles (the package is `"sideEffects": false`).
- **Text** (`summitText.describe('gen3', 'moves', 'surf')`): a separate registry so generation does not bundle the descriptions.

## Sprites (`npm run summit:assets`)

Encore's CSP only allows same-origin images, so Summit mirrors every sprite it needs and commits them. Run it on a machine with normal internet access.

- Reads every species, trainer, item and type in the frozen content **and** the current sources (so a new Pokémon can be mirrored before `summit:content` freezes it).
- Resolves Showdown paths with `@pkmn/img` and downloads from `play.pokemonshowdown.com/sprites/`:
  - Pokémon: `gen3`, `gen3-back`, `gen3-shiny`, `gen3-back-shiny` (plus each ruleset's default style). `--styles gen3frlg,gen3rs,gen5ani,ani` adds those four variants per extra style.
  - Fallback chain per Pokémon sprite: requested style, `gen3`, `gen5`, `dex` (front only), then PokeAPI FireRed/LeafGreen.
  - Trainers: the trainer's `sprite` (`red-gen3`), then `<id>-gen3`, `-gen3rs`, `-gen4`, `-gen2`, `-gen1`, `<id>`.
  - Item icons (Showdown's kebab-case `itemicons/`, then the id spelling, then PokeAPI items), all type badges for each generation in use (`???` is stored as `unknown`), and the three category badges.
- Only missing or changed files are downloaded; each request is retried 3 times on network errors, 429 and 5xx. A 404 moves to the next fallback. If every fallback fails, the run exits non-zero naming the species, after recording what did succeed.
- Writes `apps/web/public/summit/sprites/<style>/<id>.png|gif` and `sprites-manifest.json` (`{ id: { style: { path, w, h, sha256, fallbackFrom? } } }`; `fallbackFrom` names the source used when the requested style was unavailable). A byte-identical copy lives in `src/generated/sprites-manifest.json` for synchronous lookups.
- `--check` is offline: every needed sprite must be mirrored with a matching sha256 and both manifests must match. `--refresh` re-downloads everything. Set `SUMMIT_ASSETS_VERBOSE=1` to log each download.
- `/summit/sprites/*` is served with `Cache-Control: public, max-age=31536000, immutable` (`apps/web/public/_headers`). The app reads the bundled manifest copy, never the public one, so the long cache on the public manifest is harmless; a sprite file is never changed in place except by `--refresh`.

`summit:content` now also fails when a species has no manifest entry for its ruleset's default style (`gen3` front) or a trainer has no `trainers` entry, so run `summit:assets` first when adding content.

Browser API: `spriteFor('Pikachu', { style, back, shiny })`, `summitSprites.trainerSprite('red-gen3')`, `.itemIcon()`, `.typeIcon()`, `.categoryIcon()`. Each returns `{ ok: true, url, w, h, animated, fallbackFrom? }` or a typed miss `{ ok: false, reason: 'unknown-id' | 'missing-style', available }`. Render with `image-rendering: pixelated` at integer scales.

Credits for About and Terms: `SUMMIT_NOT_AFFILIATED`, `SUMMIT_CREDITS` and `SUMMIT_CREDITS_TEXT` (Showdown sprite archive, PokeAPI fallback, the `@pkmn/sim`, `@pkmn/img` and `@smogon/calc` MIT notices, and the CC0 sound pack: Nostromo battle music, Brian MacIntosh impact cues, pyranostudios whooshes, frosty ham notifications). Files and `CREDITS.txt` live in `apps/web/public/sounds/`.

## Game module

`createSummitModule(challengeId)` returns the Encore `GameModule`; `summitGameModule` is the flagship `summit`. It is registered lazily in the web registry and the generate worker (generation; no simulator); the web board and host adapter live in `apps/web` (S6-S8).

- **Puzzle** (`SummitPuzzle`): `version`, `challengeId`, `contentVersion` (the challenge version, which pins pool, trainer and location), `rulesetId`, `modifiers`, `engineVersion`, `teamSetIds`, `defaultLead` (0), `battleSeed` (4x16-bit) and `aiSeed`.
- **Generate** (`generateSummit`): resolves the challenge version for the date (the version live that day; the earliest before launch; the latest without a date, as in practice), then per attempt `makeRng(seed)` forks `team` (challenge strategy), `battle` and `ai` in that order. Attempt 0 uses the seed and attempts 1-31 use `retrySeed(seed, n)`; the first attempt passing every fair-day check wins, otherwise the highest-scoring attempt (earliest on ties).
- **Fair day** (`checkBalance`, static and pure, Gen 2-5 type chart checked against the simulator): weights 30 lead answer (someone takes at most neutral damage from Red's lead and hits it super effectively or is immune to its STAB), 25 no shared 4x weakness to a Red STAB, 20 two physical options (70+ power, not resisted) into each special wall (base SpD 90+ and 1.3x Def: Snorlax, Espeon), 15 super-effective coverage on four of six, 10 no type that four or more members are weak to. Ability immunities count (Levitate, Volt Absorb, Water Absorb, Flash Fire). About 72% of random teams pass on the first attempt; 5,000 test seeds never needed the fallback. `gradeDifficulty` is `100 - score`.
- **Encode**: `S1|summit|1|<6 set ids>|<lead>|<seed x4>|<a:b:c:d>`; strict regex; unknown versions, content versions, sets, duplicates and out-of-range seeds are rejected. `puzzleProblem` reports why a puzzle cannot be played by this build (for example an engine mismatch); `solve`/`isUnique` are trivial on valid puzzles (the fair-day invariant replaces uniqueness, ADR 0024).
- **Reducer** (`applySummitMove`): `lead` (pick; `start` locks it), then `battle` (append worker `turn` records after a structural check; `forfeit` is a loss), then `over`. A tie is a draw. `void` (worker `replay_rejected` / `version_mismatch`) ends the attempt with no result: not solved and not failed. Nothing is ever removed; the journal caps at 10,000 actions.
- **Journal** (`toJournal`, `validateJournalShape`, `isPrefix`, `mergeJournals`): compact `{v, puzzle, lead, started, actions, hashes, outcome, forfeited}` (no snapshots; restores re-simulate and hash-check). Merge (section 11): completed beats in-progress, a prefix extension beats its prefix, divergent journals keep the server copy and void the local one.
- **Score** (`battleScore`, `boundsCheck`, `resultFromState`, `SCORE_VERSION = 1`): section 10.1, including the 736 example. Bounds are shared with the API: a win needs 6 Red KOs, 1+ left and 6+ turns; a draw has 0 left and 6 KOs; HP permille is 0-1000 and consistent with what is left; the journal has between `turns - 1` (forfeit) and `turns + 5` (forced switches) actions. `turns` is the final Showdown turn number.
- **Share** (`summitShareText`): won, lost, draw, forfeit and void variants with six squares (your team standing or knocked out), turns, Battle Score and the link. It never names a Pokémon, move or item.
- **Stats** (`summitStats`, `dayStreak`, `winStreak`, `leftHistogram`, `scoreHistory`): voids are not counted; one result per date.
- **Platform** (`platform.ts`): `practiceToday(puzzle, seed)` keeps a daily's team and content and rerolls the battle and AI seeds; `summitProgressScore` ranks saves for account sync (finished > started > lead pick, then journal length; the web mirrors it and a test keeps them equal); `battlePayload` is the journal plus `outcome`, `left`, `hpPermille`, `turns`, `redKos`, `forfeited`, `switches` and the pinned versions, sent as `battle` on `POST /v1/plays` (never a score); `switchCount`.
- **Verify** (`verify.ts`, server side): `verifyBattleSubmission` checks the journal shape, that it agrees with the submitted outcome and forfeit, that its puzzle decodes against frozen content and (daily and archive) is that day's official puzzle (a staff override or the generated day), that the versions match and the result passes `boundsCheck`; then it recomputes the score and returns the lead and team. The API stores only what this returns.
- **Catalogue**: `npm run summit:catalogue` writes `apps/web/public/catalogues/summit-v1.json` with 100 "Summit trials" (`summit-cat-v1-medium-NNNN`, walked from 0001 and kept when the first attempt passes every check and the six are new). Entries store the encoded puzzle.

## Battle text (`src/text`)

`createTranslator({ trainerName, playerName?, onUnknown? })` turns the worker's protocol lines into `MessageEvent`s: `{ kind: msg | quiet | turn | switch | faint | end, text, snapshotDelta, line }`. The phrasebook is our own wording (ASCII hyphens only): the player's Pokémon are named plainly with exact HP ("Gengar lost 61 HP."), the trainer's are "Red's Snorlax" with a percentage ("Red's Snorlax lost 35% of its health."). `snapshotDelta` carries what changed (HP, status, boosts, switch-in, weather, side conditions, outcome) so the UI can animate per message; the record's snapshot stays authoritative. The translator keeps a little state (HP for percentages, weather for the right "stopped" line, the last move so Brick Break "shatters" a screen). Bookkeeping lines (`debug`, `upkeep`, `player`, ...) are `quiet` with no text. **Unknown kinds** become a generic quiet line and call `onUnknown(kind, line)` for the `battle_unknown_protocol` telemetry.

**Mechanics fixtures** (section 15 and Appendix A) live with the engine in `packages/battle-engine/src/__fixtures__/mechanics/` (77 scripted battles). Each pins a seed where the mechanic actually happens and asserts its protocol lines; `src/text/translate.test.ts` translates every golden, requires zero unknown kinds, checks hand-written wording for the key mechanics and snapshots the text for every mechanic line. Every coverage entry must be backed by a fixture's `covers`.

**Balance** (`src/node/balance-sim.ts`, section 14):

- **Report.** `npm run summit:balance -- --days 90 --battles 200` plays each date's official six against Red on rerolled battle and AI seeds, driven by the greedy bot and the `heuristic` competent bot. It writes `docs/summit/balance/` (CSV, a PNG chart and a Markdown summary). `--check` fails when more than 5% of dates fall outside a 15-85% competent-bot win rate (`--floor`, `--ceiling` and `--max-outliers` change the band). CI runs it nightly over the next 90 days with 40 battles.
- **Daily index.** `npm run summit:daily-index -- --challenge <id>` pins each official date's attempt in `src/generated/daily-index.json` (append-only; compact: one base-32 character per day from `from`, `.` for none). It takes the first fair-day attempt whose competent-bot win rate is within 20-80%. `generateSummit` uses the pinned attempt for official dailies only (ADR 0024 addendum).

**Fuzz:** `npm run summit:fuzz -- --battles 10000` (worker threads; `--start`, `--workers`). Random pool teams against Red, alternating a random-legal bot and a greedy bot; any throw, a battle past the turn cap, HP out of range, a missing or doubled result line, or any unknown protocol kind fails the run. CI runs a 500-battle sample on every push and pull request, and the full 10,000 nightly.

## Launch content v1

`gen3-classic@1` (36 sets), `red@1` (lead Pikachu, greedy AI), `mt-silver@1` (`snow-peak`) and `summit@1` (random-n 6, level 100, no modifiers, daily from 2026-11-01). All Appendix A sets pass the Gen 3 validator unchanged. All 99 abilities, items and moves are `covered` by mechanics fixtures.

## v1.1 helpers (S11)

- **Replay links** (`src/replay-link.ts`): `encodeReplayLink` / `decodeReplayLink`, versioned `R1.` tokens of at most 2,000 characters.
- **Share card** (`summitShareCard` in `src/share.ts`): the words and the six for the share image; `revealTeam: false` hides the team for today's official battle.
- **Hall of Fame** (`src/hall-of-fame.ts`): `hallOfFameEntry` for a won (not forfeited) battle, keyed by puzzle plus final log hash.
- **Sandbox** (`src/sandbox.ts`): `sandboxCatalog`, `sandboxProblem`, `sandboxContent` (a `summit-sandbox@1` challenge layered over the frozen content) and `sandboxPuzzle` (seeded with `makeRng`). Frozen content is never modified.
- **Admin** (`src/admin.ts`, `@encore/game-summit/admin`): `summitDayPreview`, `summitDayCandidate` and `validateSummitOverride` (strict decode, that date's challenge version, every static fair-day check). Win rates come from `src/generated/daily-index-stats.json`, which `npm run summit:daily-index` writes (pinned dates only re-simulate their attempt).

## v1.2: roster and modes (S12)

- **Challenge manifest.** `summit:content` writes `src/generated/challenges.json` (names, blurbs, trainer, location, strategy, schedule). `@encore/game-summit/challenges` exposes it zod-free for the app shell: `summitChallengeIds`, `latestChallenge`, `isChallengeDay`, `nextChallengeDay`, `challengesOnDay`.
- **Schedules.** `rotation` runs block `slot` of every `of` blocks of `days` days from `from` (trainer of the week: `days: 7`). `isOfficialDay` decides whether a date has an official battle (a scheduled version, or before the first scheduled day as the beta preview). The server refuses daily and archive results on other days.
- **Team strategies.** `role-balanced` (roles from `# tags:` or inferred from stats and moves, favouring new attacking types), `themed` (type, `gen<N>` tag or tag), `fixed`, and `draft` (the offer; the player keeps `pick` with a journaled `draft` move, and `battlePuzzle(state)` is the drafted six). Draft offers skip the two team-composition fair-day checks.
- **Modifiers.** `randomFoe` (Summit-only, never sent to the engine): the trainer brings random pool sets drawn from the puzzle's AI seed, sharing no species with the player (`foeTeam`).
- **Coach.** `coachAdvice` ranks leads by type matchups and speed against the trainer's lead. The `coach` move is journaled (`coached: true`) and costs 25 points (`coachUsed`, already part of score v1).
- **Badges.** `battleBadges`, `streakBadges` and `beatEveryTrainer`; nine badges in `SUMMIT_BADGES`.
- **Shiny day.** `shinyDaySlot(challengeId, date, teamSize)`: about one day in 20, one of the player's six is drawn shiny. Visual only.
- **Launch roster.** Trainers of the week (rotation from 2026-11-02, 4 weeks): Lance, Steven, Wallace, Blue (`heuristic` AI with a `mistake` rate). Weekly twists (5 weeks): inverse, Little Cup (`gen3-little-cup` pool at level 5 against Youngster Joey), Water monotype, random foe, starting hail. Draft daily: twelve offered, keep six, against Red.
- **Sprites in the bundle.** `summit:assets` also writes `src/generated/sprites-runtime.json` (`{ id: { style: "WxH[g][@fallback]" } }`); the resolver ships that, and tooling keeps the full manifest with hashes.

## v2 (S13)

- **Difficulty tiers** (`registry/difficulty.ts`, `tier.ts`): `SUMMIT_TIERS`, `tierAi`, `TIER_LEVEL_BOOST`, `generateAtTier`, `withTier`, `puzzleTier`. Every tier of a date shares the medium daily's six and seeds; a challenge may override the easy or hard AI in content (`tiers`).
- **Other generations:** pools, trainers and challenges may use `gen1` (no `Ability:`, item or nature lines; DVs and stat experience default to max) or `gen4` (per-move categories). Coverage keys are prefixed for non-Gen 3 rulesets (`gen4/ability:technician`); add a fixture to `battle-engine/src/__fixtures__/mechanics/definitions-gen1.ts` or `-gen4.ts`, pin it with `npm run summit:mechanics -- --update --only=<id>`, then mark the key `covered`.
- **Gauntlets** (`gauntlet.ts`): a challenge's `gauntlet: { stages: ['lorelei@1', ...], restore, revive }` puts trainers before its own `trainer` (the champion). Use `playSetup(state)` for the worker setup of the current battle, `carryFor`, `aliveSlots`, `gauntletOpponents`. Scores use `GAUNTLET_SCORE_VERSION`.
- **Dex** (`dex.ts`): `summitDex(states)`, `battleCredits(state)`, `dexCatalog()`.
- **Custom sets** (`legality.ts`, subpath `@encore/game-summit/legality`, lazy): `legalSpecies`, `legalItems`, `customSetProblems`, `buildCustomSet`. Regenerate the data with `npm run summit:legality` after `summit:assets` adds species. Sandbox configs take `custom` sets. The same command also writes `admin-legality-gen1.json` through `admin-legality-gen9.json` (full standard dex, staff builder only, `@encore/game-summit/admin-legality`). Imports infer an omitted ability only when the species has one legal choice. Gen 3-7 typed Hidden Power checks use the base move's learnability, fill omitted IVs for the requested type, and preserve explicit IVs and the typed move in exported drafts. Contradictory IV spreads are rejected.
- **Server verification** (`resimulate.ts`): `resimulateJournal(journal, gameId, createRuntime)` and `verifyStoredBattle(row, createRuntime)`; the caller injects `BattleRuntime`, so this module stays simulator-free.

## Per-challenge browser content

Use `loadSummitModule(id)` from `@encore/game-summit/lazy` before calling the
synchronous GameModule methods in a browser. It loads the challenge's pinned
pool, trainer, location and description text, including dependencies of every
historical challenge version and every gauntlet stage. The generate worker
uses `loadSummitModule(id, false)` to omit display text. All challenge metadata
stays available for schedule selection and badges.

`loadSummitContent(id, withText?)` prepares the same shared `summitContent` and
`summitText` registries for direct readers. `loadAllSummitContent()` prepares
the full published catalog for sandbox, Dex and Hall of Fame. Concurrent
requests share each snapshot fetch; successful snapshots stay in the store,
and failures can be retried. The registries refresh after append-only loads.
Node scripts and the API retain the full synchronous catalog: the package's
`#summit-content` import selects the eager provider for `workerd` and Node,
and the lazy provider for browsers (including the generate worker).

`summit:content` derives `src/generated/lazy-index.ts` alongside the existing
index. New content needs no loader or app edits. The Vite build emits one
hashed `summit-data-*.json` asset per dependency, shared by the page and worker;
it compacts the emitted JSON without changing any frozen source or its hash.
Even small snapshots stay external, so a new generation does not add its teams
or text to another challenge's download. Assets use the existing immutable
`/assets/*` cache policy and remain in the aggregate Summit size budget.

Vitest checks lazy/eager puzzle and battle-setup parity for every challenge,
three dates and all tiers; old versions; gauntlet dependencies; fetch isolation,
deduplication and retries; complete catalogs; the real Vite page/worker build;
shared compact assets; and Wrangler's synchronous, simulator-free import graph.

Measured on 2026-10-15 with the production web configuration: all 26 shared
snapshots total **175,994 bytes raw**. Red loads four of those assets, totaling
**54,940 bytes raw / 10,551 bytes gzip** (level 9), excluding code and sprites.
All Summit output, including those assets and both browser contexts, is
**507,539 bytes raw / 149,242 bytes gzip**, within the unchanged 680,000 /
170,000 limits. Main web output is **2,177 / 2,200 KB**; the battle engine is
**2,057,595 bytes raw / 438,877 bytes gzip**. The isolated verification build
includes the public shell files; catalogues and sprites keep their existing
separate accounting.

World Tour adds a separate 33-set Gen 9 pool spanning all nine introduction generations and five Encore exhibitions: Iris, Diantha, Professor Kukui, Leon and Nemona. Their initial schedule starts on 2026-11-16 UTC. Existing frozen generations remain unchanged. Trainer region is distinct from battle ruleset in the browsable catalogue. Shared staff drafts and the offline release workflow are documented in [battle improvements](../../docs/summit/battle-improvements.md).
