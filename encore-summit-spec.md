# Encore - Summit Game Specification

> Implements the `GameModule` contract as a pure reducer over battle-worker records. **Own game name, curated pools, seeds and wording**, with official Pokémon names, art and data under the [ADR 0003 Summit exception](docs/decisions/0003-own-generated-vs-mirror.md#addendum-2026-10-13). See [ADR 0024](docs/decisions/0024-pokemon-battle-family.md).
> **Status:** plan only, decisions locked 2026-10-13. Planned launch: `generatorVersion: 1`, frozen content v1, difficulty `medium`, beta flag `catalog.summit`. No Summit packages or runtime are implemented by this specification.

---

## 1. What Summit is

Everyone receives the same six level 100 Pokémon each UTC day and has one official battle against Red on Mt. Silver using Gen 3 singles rules. Players inspect both teams, choose a lead, then choose moves or switches. Results show Battle Score, streaks and a replay. Unlimited practice and past-date archive play support learning without affecting daily streaks.

Summit is the family name; Red on Mt. Silver is its first challenge (`gameId: summit`). Additional trainers, locations and challenges are data, with independent game ids. The [build plan v3](docs/summit-build-plan.md) supplies the architecture, roadmap and future implementation touchpoints; its reference teardown is not Encore launch content.

---

## 2. Launch preset and mechanics

- Challenge: `summit`; trainer `red@1`; location `mt-silver`; pool `gen3-classic@1` (36 curated Gen 1-3 non-legendary sets).
- Ruleset: Gen 3 singles (`gen3customgame`), six per side, level 100, IVs 31, authored EVs and natures, maximum PP with PP Ups. No challenge modifiers at launch.
- Physical/special category is decided by type in Gen 3. UI descriptions, category labels, items, abilities, status, weather and damage previews must describe Gen 3 behaviour.
- Red always leads Pikachu. His `greedy` AI prefers KO-capable moves, breaking ties by accuracy; otherwise it maximises expected damage (mid-roll times accuracy). If no damaging move is super effective, it has a 12% seeded chance to select a status move. Forced switches pick the reserve with the strongest move matchup; Red never switches voluntarily. AI randomness is independent of battle RNG.
- One difficulty: `medium`. `hint()` is `null` at launch. Coach is v1.2, not a launch hint.

---

## 3. Product rules (launch)

1. **Daily:** `dailySeed(gameId, date, 'medium')` uses today's UTC date. It determines the six from the challenge pool, battle seed and AI seed. Everyone has identical daily conditions; the countdown shows 00:00 UTC and its local-time equivalent.
2. **Lead:** any of the six may be chosen before starting. Start locks the lead and records it in the journal. Lead changes after start are rejected.
3. **Official attempt:** one per day per identity. Resume after reload or account sync; no restart, reroll or undo. First completion is final. A rejected restored journal is void, with no result or streak change and no replacement official attempt.
4. **Actions:** use a legal move or switch. Moves at 0 PP are disabled; when all PP is exhausted, only Struggle is offered. A voluntary switch costs the turn. A faint forces a switch with no cancel or Give up until a replacement is chosen. Confirmed Give up forfeits and records a daily loss; leaving practice ends that practice run.
5. **Outcome:** defeating all six of Red's Pokémon wins. All player Pokémon fainted or a forfeit loses. Mutual last faint is displayed as Draw and counts as a loss. At 500 turns the battle draws and counts as a loss.
6. **Practice:** unlimited, no daily streak effects or official leaderboard entries. Launch offers today's six with fresh battle/AI seeds and a random-team practice mode. Practice must not reveal today's official RNG. Sandbox and practice undo arrive in v1.1; official and archive actions remain final.
7. **Archive:** past dates only, capped at yesterday; reject today's date in archive mode. Archive play never changes daily streaks. An unfinished past daily is shown in the archive and may resume as archive play; abandonment alone is not a daily loss. A live daily that crosses midnight still records its result and streak against its journal's start date, while the next daily becomes available.
8. **Stats:** played, win percentage, current/best win streak, day streak (consecutive days played), histogram of Pokémon left on wins, and Battle Score history. Played includes finished wins/losses, including draws and forfeits; unfinished/void attempts have no finished result. Daily loss resets the win streak; practice and archive never change it.
9. **Share:** own spoiler-free wording, six squares, Pokémon left or opponent KOs, turns, Battle Score and a link. Separate Win/Loss/Draw variants; do not expose sets, actions or the official seed in today's share text.

---

## 4. Generation, worker authority and saves

`generate` is pure and uses `makeRng(seed)` forks for `team`, `battle` and `ai`; battle seeds are four 16-bit values. Static pure balance checks require an answer to Red's lead, avoid shared 4x weaknesses to his STAB attacks and require at least two physical options against Snorlax. Failed candidates retry with `retrySeed`. Simulation-based balance reports run offline only.

The **fair day** invariant replaces solution uniqueness: everyone gets identical pinned conditions and suitable teams, not a unique winning move sequence. `solve` / `isUnique` return trivially on a valid puzzle, as with Kinship.

The exact pinned `@pkmn/sim` is loaded only in a lazy module battle worker. The module and registries never import it. The worker returns `TurnRecord`s (`action`, `logHash`, `snapshot`, `outcome`); the module only reduces those records. The board owns the client, and the host persists journals before animations, owns timers and makes API calls. Native buttons and keyboard input share these actions under the Summit input exception.

Journals are append-only, with the initial team/lead, date, seeds and pinned generator/content/engine versions. Every restore re-simulates all actions and checks hashes without simulator timestamp lines. `replay_rejected` or `version_mismatch` ends in `void`, with a notice. RPC is versioned (`v:1`), with `init`, `choose`, `replay`, `dispose`, illegal-choice/crash/replay/version errors and a 30-second watchdog. Reload after a worker crash replays the saved journal.

Sync chooses completed over in-progress, a journal extension over its prefix, and the server copy over a divergent local journal; the divergent attempt is voided with a notice. Official play uses a `navigator.locks` lock per game/date; without the Locks API it is read-only. Guest progress, including an unfinished journal, is claimable once after sign-in. If IndexedDB is unavailable, in-memory play warns that reload will lose progress. Browsers without module workers show an unsupported-engine message.

Puzzles pin `generatorVersion`, `contentVersion`, `rulesetId`, modifiers and `engineVersion`. Encoding is strict: `S1|<challenge>|<content v>|<6 set ids>|<lead>|<seed x4>|<ai seed>`. Engine upgrades cut over at 00:00 UTC, bump generator version, re-pin fixtures, void old-engine in-progress official battles and retain completed records. Unsupported historical replay versions must be rejected rather than silently replayed with a different engine.

---

## 5. Content system

### 5.1 Content model

- **Ruleset:** generation-specific singles format, category split, type chart and sprite generation. Gen 3 launches first; Gen 1-9 entries can be added later.
- **Pool:** named, versioned set collection for a ruleset, such as `gen3-classic`.
- **Trainer:** name, sprite, team, lead policy, AI profile/parameters and authored lines.
- **Location:** name, stage/background art, palette tokens and visual ambience; no music at launch.
- **Challenge:** trainer + location + pool + ruleset + team strategy + modifiers + level + team size + schedule. **One challenge equals one Encore `gameId`**, built through `createSummitModule(challenge)`.
- **Schedule:** pure date-to-active-challenges selection, including flagship daily and later events or trainer-of-the-week.

Each challenge has independent seeds, plays, streaks, stats, progress sync, catalogue and boards. Team strategies are pure `(rng, pool, ctx) -> team`: launch `random-n` with six, later `role-balanced`, `draft`, `themed` and `fixed`. Modifiers are recorded in both challenge and puzzle. Trainer lead policies can be `fixed`, `random-seeded` or `ai-counter`; Red uses fixed slot 0.

### 5.2 Authoring, validation and freezing

Planned sources live in `packages/game-summit/content/`: Showdown export text for pools/trainer sets and small definitions for trainers, locations and challenges. Optional comment metadata supplies role tags and weights. Appendix A records the proposed launch sources in full.

The planned `summit:content` compiler uses the **full** Node `@pkmn/sim` `TeamValidator` to validate generation, moves, abilities, items and EV/IV caps before freezing content. It computes displayed stats/BST and requires our own ability/item/move descriptions, complete sprite manifests and mechanics fixtures for every used effect. The runtime's stripped legality/learnset data is never the content validator.

Published pool, trainer and challenge versions are immutable. The compiler refuses to overwrite `src/generated/<kind>-<id>-v<N>.json`; changes create a new version plus a UTC schedule cut-over and content changelog. Retain old snapshots for archive dates. Imported trainer-simulator teams remain curated drafts until validated; never auto-publish them.

---

## 6. Assets and presentation

Self-host the sprites referenced by compiled content under `/summit/sprites/`, with a manifest recording style, dimensions/size, fallback and hash. Encore's CSP allows self-hosted images; there is no runtime hotlink dependency. Launch uses Gen 3 front/back sprites, optional shiny variants and trainer/item/type/party icons. Resolve naming through asset tooling, commit the output, preload the lead pair and lazy-load the rest. Integer pixel scaling and manifest dimensions avoid blur and layout shift.

The launch `encore` skin combines Encore chrome with Mt. Silver's pixel-art stage. Tokens and pure presentation slots cover stage, sprites, HP, menus, sheets, cards, leaderboard rows and replay controls. Skins and location palettes never own battle logic. Motion respects reduced motion, including disabling snowfall. Recorded-state fixtures support design and visual regression without playing a battle.

---

## 7. Catalogue and platform integration

Register a `pokemon-battle` family, one module/renderer per enabled challenge and beta flag `catalog.summit`. Use Encore's existing daily/archive/practice host, play APIs, result sheets, analytics, progress sync and Premium endless gate. A frozen Summit trials catalogue uses tokens such as `summit-cat-v1-medium-0001` and `practiceSeed('summit', token)`. Summit preferences are separate from grid-game preferences.

Future implementation must follow [build-plan §20](docs/summit-build-plan.md#20-implementation-reference-codebase-touchpoints): worker-only Vite aliases/plugins, registry and host adapter, save/merge rules, shared contracts, API leaderboard services and migrations with forced RLS. These are implementation references, not changes delivered by this docs-only phase.

---

## 8. Screens (launch)

- **Summit hub (`/summit`):** today's Red/Mt. Silver challenge card, UTC countdown, attempt status and links to leaderboard, archive, practice and how to play. Later challenges add cards.
- **Pre-battle:** six team cards with sprite, types, item, ability description, stats and moves (type/category/power/accuracy/PP); Set as lead controls. Show Red's full six sets and a speed check strip comparing both teams. Start battle and Practice today's six actions.
- **Battle:** stage, HP boxes and party pips, 2x2 move grid, and move detail showing PP, type, category, power, accuracy, effectiveness and expected damage range percent against the active foe. Damage ranges default on and are equally available to everyone. Include Pokémon switch sheet, confirmed Give up, collapsible log, turn number and remaining-team counts. Support arrows, Enter, `S`, Esc, live regions, text HP and reduced motion.
- **Result:** Win/Loss/Draw, both six-tile team rows, Pokémon left, turns, score breakdown, "Better than N% of today's players", leaderboard rank when ranked, win streak and day streak. Actions: Share, View replay and Practice today's six. Battle report is a v1.1 addition; do not present a working report action at launch.
- **Replay viewer:** own finished battles with a turn scrubber, play/pause and speed controls. Today's other players' official replays are locked until the UTC day closes. Shareable encoded replay links arrive in v1.1.
- **Archive/practice:** past-date calendar with win/loss/unfinished marks and resume links; today's-six or random-team practice selection. Today is unavailable in archive.
- **Leaderboard:** Today, Season, Streaks and All-time tabs with scopes, own pinned row, breakdowns and closed-day replay access (§10.2).
- **Settings:** text speed, auto-advance, animations and damage ranges. Launch also supports 2x battle speed and skipping animations. Sound/haptics are v1.1 and selectable skins are later; planned preferences may carry these fields before controls are enabled.
- **How to play / About:** daily and turn rules, Gen 3 mechanics notes, Showdown engine/sprite credits and the Summit "not affiliated" notice (§11).

All controls have 44 px targets and visible focus. Screen-reader messages coalesce fast text queues. Use Encore tokens and English copy with ordinary hyphens; dates/numbers use Encore's formatting helpers.

---

## 9. Stats, results and integrity

The server writes `battle_results` for every Summit play mode, including wins, losses, draws and forfeits. Practice can therefore have stored results/replays while remaining excluded from official streaks and boards. Store the journal and exact engine version for potential future verification. Void attempts have no result.

Launch trusts client simulation (D10). Seeds and journals are inspectable/scoutable by technical players, just as client-side Glyph and Kinship answers are. Mitigations are separate practice RNG, no today archive, append-only official attempts, first completion final, bounded server-side scoring, moderation and public opted-in replays after day close. Replay validation ensures consistency, not proof of honest play. Server re-simulation is a future option; client clock skew retains Encore's existing daily exposure.

Aggregate percentile/stats for today are available only after the caller finishes its official play, or once the UTC day has closed. Public replay access is limited to closed dates and opted-in leaderboard entries.

---

## 10. Battle Score and boards

### 10.1 Score formula (0-1000)

For a **win**:

- Win: 500 points.
- Pokémon left: `50 * left`, at most 300.
- Team HP: `round(0.15 * hpPermille)`, at most 150. `hpPermille` is average remaining HP across **all six** in permille, with fainted slots contributing zero; this is average HP percent times 1.5, rounded to whole points.
- Pace: `max(0, 50 - 2 * max(0, turns - 6))`. It is 50 at six turns or fewer and zero at 31 or more.

For a **loss**, including Draw or forfeit: `min(200, 40 * redKos)`. Win, survival, HP and pace bonuses do not apply. Every win outranks every loss. Future Coach use (v1.2) subtracts 25 points and shows an icon; launch has no Coach penalty.

Example: three left, 41% average team HP and 19 turns gives `500 + 150 + 62 + 24 = 736`.

The **server computes score** from submitted bounded fields; never accept a client score. A win requires `redKos = 6`, `1 <= left <= 6`, and `turns >= 6`. Validate `0 <= hpPermille <= 1000`, bounded turns/KOs/left and journal consistency with turns (at most 10,000 actions; forced-switch choices are journal actions too). Store `score_v`; never mix score formula versions on one board.

Ranking: score descending, then turns ascending, then `completed_at` ascending. Show the point breakdown on the result sheet and when expanding a leaderboard row.

### 10.2 Boards and scopes

- **Today:** official daily for one challenge; Rank, Player, six survival pips, Turns, Score. Only the first official completion per player/date counts; practice and archive never publish here. Date picker allows past days. Distribution buckets are 50 points; empty state: "Be the first to beat Red today".
- **Season:** UTC calendar month, sum of daily scores with one score per day; Rank, Player, Days played, Wins, Season points.
- **Streaks:** current and best win streak; Rank, Player, Current, Best. Reuse existing streak infrastructure.
- **All-time:** total wins, then average score; Rank, Player, Wins, Avg score, Best.
- **Trainers (v1.2):** challenge picker followed by the Today-style board; not a launch tab.

Scopes are **Everyone / Friends**, using existing friendships. Pin the player's own row with "Top N%". Guests see percentile/distribution; a ranked entry needs a signed-in, opted-in `leaderboard_profiles` profile. Tapping a row opens score details and View replay only after the day's UTC close. On mobile show rank, name, pips and score; turns sit in expanded details.

Planned boards extend existing leaderboard contracts/routes with `battle_daily`, `battle_season`, `battle_alltime`; Streaks reuses `streak`. Future storage uses `battle_results`, `leaderboard_battle_daily`, `leaderboard_battle_season` and `battle_daily_stats`, with forced RLS and completion-transaction updates. Both successful and failed play paths publish eligible official results; existing minimum elapsed-time checks apply.

---

## 11. Credits, budgets and release boundary

About/Terms must say: "Summit is an unofficial fan game and is not affiliated with, endorsed by, or sponsored by The Pokémon Company, Nintendo, Game Freak, or Creatures." Credit the Showdown engine and sprite sources, and retain applicable third-party package notices. The exception covers the Summit family only; other games retain ADR 0003.

D9 gives the lazy `battle-engine-*` worker a separate **2.6 MB raw / 600 KB gzip** budget, excluded from the planned 2,200 KB main bundle total. Sprites are separate static assets. Target engine readiness within 1.5 seconds on mid-range Android/4G, turns within 50 ms and 100-turn replay within 500 ms; dispose the battle on unmount. These are future gates, not measurements certified by this docs phase.

Launch requires full content legality, frozen-version, mechanics coverage, differential/golden/replay, cross-browser determinism, balance, API/RLS, browser/accessibility and performance checks described in [build-plan §§14-15](docs/summit-build-plan.md#14-testing). This specification adds no dependencies, packages, migrations, runtime code or launch announcements.

---

## Appendix A: launch content v1 (proposed sources, pending compiler validation)

All Level 100, IVs 31 (omit IV lines), Gen 3 rules. Natures and EVs as written. **The P2 compiler run is the authority on legality.** If it flags a move as unlearnable in Gen 3, replace it with the nearest legal move of the same role and note it in the content changelog. Several Gen 3 tutor and egg moves sit right on the edge.

### A.1 `content/trainers/red.txt` (Red v1, lead = Pikachu)

```
Pikachu @ Light Ball
Ability: Static
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Iron Tail
- Quick Attack
- Thunder Wave

Espeon @ Leftovers
Ability: Synchronize
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Psychic
- Shadow Ball
- Morning Sun
- Reflect

Snorlax @ Leftovers
Ability: Immunity
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Body Slam
- Earthquake
- Shadow Ball
- Curse

Venusaur @ Leftovers
Ability: Overgrow
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Giga Drain
- Sludge Bomb
- Earthquake
- Sleep Powder

Charizard @ Charcoal
Ability: Blaze
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Flamethrower
- Dragon Claw
- Earthquake
- Aerial Ace

Blastoise @ Leftovers
Ability: Torrent
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Surf
- Ice Beam
- Earthquake
- Rapid Spin
```

The four status or utility moves (Thunder Wave, Reflect, Curse, Sleep Powder) give the greedy AI's 12% status rule something to use. Rapid Spin clears the player's Spikes (from Skarmory).

### A.2 `content/pools/gen3-classic.txt` (pool v1, 36 sets, Gen 1-3 non-legendary)

```
# id: gen3-classic | ruleset: gen3 | version: 1

Gyarados @ Leftovers
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Earthquake
- Double-Edge
- Hydro Pump

Jolteon @ Magnet
Ability: Volt Absorb
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Thunder Wave
- Shadow Ball
- Substitute

Alakazam @ Twisted Spoon
Ability: Synchronize
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Psychic
- Fire Punch
- Thunder Punch
- Recover

Machamp @ Leftovers
Ability: Guts
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Cross Chop
- Rock Slide
- Earthquake
- Bulk Up

Gengar @ Leftovers
Ability: Levitate
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Ice Punch
- Psychic
- Hypnosis

Starmie @ Leftovers
Ability: Natural Cure
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Surf
- Thunderbolt
- Ice Beam
- Recover

Lapras @ Leftovers
Ability: Water Absorb
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Surf
- Ice Beam
- Thunderbolt
- Confuse Ray

Arcanine @ Charcoal
Ability: Intimidate
EVs: 4 HP / 252 SpA / 252 Spe
Naive Nature
- Flamethrower
- Extreme Speed
- Iron Tail
- Roar

Rhydon @ Leftovers
Ability: Rock Head
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Earthquake
- Rock Slide
- Megahorn
- Swords Dance

Exeggutor @ Leftovers
Ability: Chlorophyll
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Giga Drain
- Psychic
- Sleep Powder
- Explosion

Aerodactyl @ Choice Band
Ability: Rock Head
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
- Rock Slide
- Earthquake
- Double-Edge
- Aerial Ace

Dragonite @ Leftovers
Ability: Inner Focus
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Earthquake
- Double-Edge
- Aerial Ace

Scizor @ Leftovers
Ability: Swarm
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Swords Dance
- Steel Wing
- Silver Wind
- Quick Attack

Heracross @ Choice Band
Ability: Guts
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Megahorn
- Brick Break
- Rock Slide
- Earthquake

Tyranitar @ Leftovers
Ability: Sand Stream
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Rock Slide
- Earthquake
- Iron Tail

Skarmory @ Leftovers
Ability: Keen Eye
EVs: 252 HP / 4 Atk / 252 Def
Impish Nature
- Drill Peck
- Spikes
- Toxic
- Roar

Umbreon @ Leftovers
Ability: Synchronize
EVs: 252 HP / 4 Def / 252 SpD
Calm Nature
- Feint Attack
- Toxic
- Confuse Ray
- Moonlight

Blissey @ Leftovers
Ability: Natural Cure
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
- Seismic Toss
- Ice Beam
- Toxic
- Soft-Boiled

Houndoom @ Leftovers
Ability: Flash Fire
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Fire Blast
- Crunch
- Shadow Ball
- Pursuit

Kingdra @ Leftovers
Ability: Swift Swim
EVs: 4 HP / 252 SpA / 252 Spe
Modest Nature
- Rain Dance
- Hydro Pump
- Ice Beam
- Dragon Breath

Donphan @ Leftovers
Ability: Sturdy
EVs: 252 HP / 252 Atk / 4 Def
Adamant Nature
- Earthquake
- Double-Edge
- Rapid Spin
- Toxic

Steelix @ Leftovers
Ability: Rock Head
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Earthquake
- Iron Tail
- Explosion
- Roar

Ampharos @ Leftovers
Ability: Static
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Thunderbolt
- Fire Punch
- Thunder Wave
- Light Screen

Crobat @ Leftovers
Ability: Inner Focus
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
- Sludge Bomb
- Aerial Ace
- Shadow Ball
- Haze

Sceptile @ Miracle Seed
Ability: Overgrow
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Leaf Blade
- Thunder Punch
- Earthquake
- Leech Seed

Blaziken @ Leftovers
Ability: Blaze
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Bulk Up
- Sky Uppercut
- Rock Slide
- Fire Blast

Swampert @ Leftovers
Ability: Torrent
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Earthquake
- Surf
- Ice Beam
- Protect

Ludicolo @ Leftovers
Ability: Swift Swim
EVs: 4 HP / 252 SpA / 252 Spe
Modest Nature
- Rain Dance
- Surf
- Giga Drain
- Ice Beam

Breloom @ Leftovers
Ability: Effect Spore
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Spore
- Focus Punch
- Sky Uppercut
- Mach Punch

Gardevoir @ Leftovers
Ability: Trace
EVs: 4 HP / 252 SpA / 252 Spe
Modest Nature
- Psychic
- Thunderbolt
- Calm Mind
- Hypnosis

Aggron @ Leftovers
Ability: Rock Head
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Double-Edge
- Earthquake
- Rock Slide
- Iron Tail

Medicham @ Choice Band
Ability: Pure Power
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
- Brick Break
- Rock Slide
- Shadow Ball
- Fake Out

Flygon @ Leftovers
Ability: Levitate
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
- Earthquake
- Dragon Claw
- Fire Blast
- Steel Wing

Milotic @ Leftovers
Ability: Marvel Scale
EVs: 252 HP / 252 Def / 4 SpA
Bold Nature
- Surf
- Ice Beam
- Recover
- Toxic

Salamence @ Leftovers
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Naive Nature
- Dragon Dance
- Earthquake
- Dragon Claw
- Fire Blast

Metagross @ Leftovers
Ability: Clear Body
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Meteor Mash
- Earthquake
- Explosion
- Agility
```

**Additional mechanics fixtures for [build-plan §15](docs/summit-build-plan.md#15-gen-3-mechanics-checklist-launch-content-the-compiler-coverage-gate-keeps-this-in-sync-as-pools-grow)** (required by the coverage gate): Choice Band lock, Spikes plus Rapid Spin, Roar forced switch (drag), Pursuit on switch, Focus Punch (fails if hit), Fake Out (first turn only), Protect, Substitute, Haze, Reflect / Light Screen, Trace, Water Absorb, Keen Eye, Inner Focus (flinch immunity), Truant (not in v1), Soft-Boiled / Moonlight / Morning Sun (Gen 3 weather scaling), Curse (non-Ghost), Spore / Hypnosis / Sleep Powder, Thunder Wave, Toxic, Confuse Ray, Seismic Toss, Dragon Dance, Agility, Rain Dance, Swift Swim, Sand Stream chip, Explosion (Gen 3 defence halving, user faints, possible draw).

### A.3 Location and challenge v1

- `locations/mt-silver.ts`: name "Mt. Silver", stage `snow-peak` (night sky, snow layers, light snowfall overlay disabled under reduced motion).
- `challenges/red-mt-silver.ts`: `id: 'summit'`, trainer `red`, location `mt-silver`, pool `gen3-classic@1`, team strategy `random-n` (n = 6) plus the `balance.ts` checks, level 100, modifiers `[]`, schedule daily from the launch date.

### A.4 Own text needed before launch (written in P2)

- Short descriptions for every ability (about 30), item (about 8) and move (about 75) in v1, in Encore voice, Gen 3 behaviour, no long dashes. Example: "Levitate: Ground moves miss this Pokémon."
- Red's lines: intro "...", outro "...". Location blurb. How-to-play steps.

---
