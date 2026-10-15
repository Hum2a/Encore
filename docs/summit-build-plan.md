# Summit (working name): Pokémon battle daily, build plan v3

Status: implementation in progress. v1 written 13 October 2026; v2 the same day with decisions locked, the extensibility model, the asset pipeline, the improvements roadmap and the leaderboard design; v3 adds codebase touchpoints, launch content and corrections to the API design. Build prompts: `encore-summit-build-prompts.md`. Local implementation progress is recorded below.

Implementation update (2026-10-13): S0 documentation and the S1 reusable battle-engine foundation are implemented locally. Summit content, the GameModule, renderer and platform integration remain planned. See the S1 verification record below; this is not a public launch or mobile performance certification.

"Summit" / `game-summit` is the Encore game name (own name, D7). Red on Mt. Silver is the first **challenge**. More trainers, characters and locations get added as data later.

---

## 0. Summary

- **What we're building:** an Encore game where everyone gets the same six level 100 Pokémon each day and has one official battle against Red, with Gen 3 rules on Showdown's engine. It runs entirely inside Encore. On top of daily-red parity it adds replays, post-battle reports, a battle leaderboard, practice tools and new modes (section 9).
- **Extensibility is the core design goal:**
  - Adding a Pokémon means adding a set to a text file in Showdown export format.
  - Adding a trainer, location or challenge means adding one small data file.
  - The visual design is a swappable "skin" built on tokens plus slot components, with a fixtures page for iterating without playing (sections 5-7).
- **Engine:** pinned `@pkmn/sim` in a lazy Web Worker, with data the game never reads stripped out (2.07 MB raw / 437 KB gzip). Measured deterministic: identical to the full engine on 200 of 200 seeds.
- **Sprites:** the Showdown fork in the trainer simulator is the _server_ repo and contains no images. Showdown serves sprites from `play.pokemonshowdown.com/sprites/`, which has `gen3`, `gen3-back`, `gen3-shiny`, `gen3frlg`, `gen3rs`, `ani`, `gen5ani`, `trainers` (for example `blue-gen3`), `itemicons`, `types` and `gen5icons`. A one-off sync script downloads only what the content uses into Encore, because Encore's content security policy blocks images from other sites (section 6).

---

## 1. Decisions (locked 13 Oct 2026)

| #   | Decision            | Locked choice                                                        | Consequences in this plan                                                                                                                                                                                                                            |
| --- | ------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | IP and content      | **B: official Pokémon names, art and data on encore.casa**           | Add a product-owner exception to ADR 0003, with the addendum pattern ADR 0020 used. Update the IP line in `CLAUDE.md`/`AGENTS.md` (then `rules:sync`) so coding agents don't strip Pokémon content. Standard "not affiliated" notice in About/Terms. |
| D2  | Battle engine       | **A: `@pkmn/sim`, exact pin, Encore adapter**                        | `@encore/battle-engine` package (section 4).                                                                                                                                                                                                         |
| D3  | Teams               | **A: own seeds via `makeRng`, own curated pools**                    | Pools authored by us (section 5.2).                                                                                                                                                                                                                  |
| D4  | Day boundary        | **A: UTC**                                                           | Countdown shows the local time of 00:00 UTC.                                                                                                                                                                                                         |
| D5  | Design              | **Workshop later; make iteration trivial**                           | Skin system, slot components, fixtures gallery, visual snapshots (section 7).                                                                                                                                                                        |
| D6  | Difficulty          | **A: one difficulty (`medium`) at launch**                           | Data model already carries AI profiles, so tiers can be added later (section 9).                                                                                                                                                                     |
| D7  | Names               | **A: own game name; Red first; more characters and locations later** | Challenge, trainer and location registries (section 5).                                                                                                                                                                                              |
| D8  | Leaderboard         | **Yes: intuitive, expansive, easy to read**                          | Battle Score, boards, migration plus RLS at launch (section 10).                                                                                                                                                                                     |
| D9  | Bundle budget       | **Recommendation adopted:** separate engine budget                   | `size.mjs` excludes `assets/battle-engine-*` from the 2,200 KB main budget and gives it its own limit: 2.6 MB raw / 600 KB gzip (section 13).                                                                                                        |
| D10 | Server verification | **A: trust the client at launch**                                    | Journals are stored with results, so verification can be switched on later without changing data (section 12).                                                                                                                                       |
| D11 | Draw (mutual faint) | **Counts as a loss, shown as "Draw"**                                | Share and result variants.                                                                                                                                                                                                                           |

---

## 2. Reference teardown: what daily-red.com actually does

Captured from the live site (bundles `index-Dyiv8VBA.js`, `worker-BUV0xjXf.js`) on 13 October 2026. This is the behaviour spec we are matching. **Do not copy their code, copy text, pool data or styling.** Re-implement the behaviour.

### 2.1 Daily cycle

- Puzzle No. 1 is 2026-10-12. The number is days since launch + 1.
- **The day boundary is the player's local midnight**, with a countdown to the next one. Encore uses UTC (see D4).
- One official battle per day. Practice runs are unlimited and never recorded.
- The page says the team comes from "Generations 1-3", with every battler at level 100.

### 2.2 Team generation

- A fixed **pool of 30 sets**, versioned (`poolVersion: 1`). Each set has species, item, ability, nature, EVs, IVs (all 31) and 4 moves. Species: Gyarados, Jolteon, Flygon, Breloom, Slowbro, Houndoom, Arcanine, Alakazam, Machamp, Gengar, Rhydon, Starmie, Scizor, Heracross, Kingdra, Donphan, Tyranitar, Sceptile, Blaziken, Swampert, Ludicolo, Shiftry, Gardevoir, Aggron, Medicham, Manectric, Camerupt, Milotic, Salamence, Metagross.
- Daily team = seeded Fisher-Yates shuffle of the pool (seed string `${date}:team:v1`, custom hash + mulberry32-style PRNG), then the first 6. The default lead is slot 0, and the player can pick any lead.
- Practice uses the same day's six in a different seeded order, with a fresh random battle seed, so practice never reveals the official battle's RNG.
- Natures are mostly neutral (Serious), with a few Modest/Adamant/Timid/Bold. EVs are 252/252 plus 6 leftover (there is a fallback heuristic: the two highest relevant base stats, skipping Atk with no physical moves and SpA with no special ones). PP is at max (PP Ups applied). Gender is fixed to male.

### 2.3 The champion

- A fixed six, always the same lead. Pikachu (Light Ball), Espeon, Snorlax, Venusaur, Charizard, Blastoise. All level 100, IV 31, neutral nature, held items, 4 damaging moves each.
- The champion never speaks: there is one ellipsis line before and after the battle.

### 2.4 Battle engine

- Showdown `Battle` with `formatid: gen3customgame`, so team validation is off. It runs in a module Web Worker, about 7.05 MB raw. Message protocol is `init`, then `choose`. Replies are `{s: state snapshot, ev: text events}`, and a 30 s watchdog treats no reply as a failure.
- Battle seed: four 16-bit ints, each derived from `hash(`${seed}:battle:${i}`)`. For the daily, `seed` is the date string.
- AI RNG: a separate stream seeded with `${seed}:ai`.
- Gen 3 rules: physical/special is decided by type, abilities and items work as in Gen 3, and Lightning Rod does not redirect in singles.

### 2.5 Champion AI (behaviour spec)

- Scores each usable move with `@smogon/calc` (gen 3): expected damage = (min roll + max roll) / 2 × accuracy / 100, using current HP, boosts, status and weather.
- **KO-capable moves first** (accuracy breaks ties). Otherwise the highest expected damage.
- If no damaging move is super effective and it has status moves, there is a 12% chance it uses a random status move. The champion's moveset has no status moves, so this never fires for him, but it matters for future trainers.
- **Forced switch** after a faint: sends in the party member whose best move scores highest against the player's active battler.
- **It never switches voluntarily.**

### 2.6 Persistence and resume

- localStorage key `dailyred_v1`: `{version, firstDate, lastPlayedDate, days: {date: {status: started|won|lost|void, journal?|result?}}}`.
- Journal: `{version: 2, poolVersion: 1, date, seed, startedAt, initialTeam, initialLead, actions: [{type: move|switch, idx}]}`. On resume it re-simulates from the seed and every action, and throws "Replay rejected" if anything is inconsistent. Validation is strict (exactly 6 unique sets, 4 moves each, IVs 31, at most 10k actions).
- An unfinished official battle from a past day becomes `void` and is not counted in stats.
- `navigator.locks` stops two tabs from running the same official battle. A browser without the Locks API can't resume an official battle.
- RUN in the official battle counts as a loss after a confirmation. RUN in practice just ends it.

### 2.7 Stats and share

- Four counters: Played, Win %, Win streak (consecutive days won), Day streak (consecutive days played).
- Share text has three variants (won / lost / left unfinished): your six as squares (alive vs fainted) on a win, or the champion's six (KO'd vs not) on a loss, plus "x/6 left" or "x/6 KO'd", the turn count, the streak, a hashtag and the URL.

### 2.8 UI

- Dark theme, pixel display font, a Game Boy Advance-style battle scene with FireRed/LeafGreen sprites hotlinked from the PokeAPI GitHub repo, and HP boxes with party pips.
- Move menu in a 2×2 grid with a type swatch on each move. A side panel shows PP, type, category, power, accuracy and an effectiveness preview against the opponent's active battler (for example "Normal damage").
- POKéMON (switch sheet listing all six with HP and "uses your turn") and RUN (yes/no in the text box).
- Text box messages advance with ▼. There is a text speed setting (Normal / Fast, Fast by default). Arrow keys move the cursor and Enter confirms.
- A scrolling battle log with a "You 6, Red 6" counter and a turn counter.
- Home screen: hero, lead picker, team cards (stats, item, ability, base stat total, moves, "Set as lead"), the champion's team, the stats panel, how to play and FAQ.
- Result screen: big WON/LOST header, two rows of six tiles (yours and his), stats, the countdown and a practice CTA.
- Also present: Google Analytics plus an ad-consent flow. Encore uses first-party analytics only.

---

## 3. Product rules (launch)

1. **Daily:** today's UTC date gives `dailySeed(gameId, date, 'medium')`. From that come the team (6 from the challenge's pool, picked by the challenge's team strategy), the battle seed and the AI seed. Everyone gets the same thing.
2. **Lead pick** before the battle starts. It's locked once started and is part of the journal.
3. **One official attempt per day per identity.** It resumes after a reload or on another device, and can't be restarted or rerolled.
4. **Turn actions:** a move (0 PP is disabled; Struggle when everything is at 0) or a switch (costs the turn). After a faint you must switch (no cancel). Give up = forfeit: confirmed, then a loss in the daily.
5. **Win:** all six of Red's Pokémon fainted. **Lose:** all yours fainted, or forfeit. **Draw** (mutual last faint) counts as a loss. **Turn cap:** 500, then a draw.
6. **Practice** never touches streaks. Three kinds: (a) today's six on a fresh seed, (b) a random team, and (c) a sandbox from v1.1 (section 9).
7. **Archive:** any past date (today is excluded, so you can't scout the official RNG). Archive plays don't affect daily streaks.
8. **Stats:** played, win %, current and best win streak, day streak (consecutive days played), a histogram of Pokémon left on wins, and a Battle Score history.
9. **Share:** spoiler-free. Six squares, Pokémon left or KO'd, turns, Battle Score and the link. Own wording.

---

## 4. Architecture

### 4.1 Packages

```
packages/
  battle-engine/                @encore/battle-engine   game-agnostic, reusable for any battle game
    src/runtime.ts              BattleRuntime: wraps @pkmn/sim Battle; init/choose/replay/destroy
    src/format.ts               ruleset + modifiers -> Showdown format string (gen3customgame@@@Rule,...)
    src/seed.ts                 makeRng -> 4x16-bit Showdown seed; ai rng fork
    src/protocol.ts             typed Showdown protocol parser
    src/snapshot.ts             compact view state
    src/analysis.ts             per-turn damage/KO/crit/miss extraction (for reports, sec 9)
    src/worker.ts, client.ts    versioned RPC, watchdog, error codes
    src/ai/                     registry: greedy | heuristic | scripted | random (+ params)
    build/stub-data.ts          Learnsets Proxy + empty Legality/Text
    build/vite-plugin.ts        load hook stubbing @pkmn/sim learnsets/legality/text in the worker chunk
  game-summit/                  @encore/game-summit
    content/                    authored source (section 5) - Showdown export text + small TS defs
    src/generated/              frozen compiled content (JSON), produced by summit:content
    src/registry/               challenges, trainers, locations, pools, team strategies, modifiers
    src/summit-module.ts        createSummitModule(challenge) -> GameModule (no sim import)
    src/journal.ts, encode.ts, generate.ts, balance.ts, share.ts, stats.ts, score.ts
    src/text/                   protocol -> message phrasebook (own copy), per-language ready
    scripts/                    summit-content.mjs, summit-assets.mjs, summit-balance.mjs, summit-catalogue.mjs
```

**Rules:**

- `createSummitModule` and the registries must never import `@pkmn/sim`, because the web registry and generate worker import modules statically. The sim is only reached through the lazy battle worker.
- Engine-agnostic code goes in `battle-engine`; anything Pokémon-content or Summit-specific goes in `game-summit`.
- Extend the no-`Math.random` / no-`Date.now` lint to `packages/battle-engine/**`. Strip the sim's `|t:|` timestamp lines before hashing.

### 4.2 Engine spike (13 Oct 2026, Node 22, esbuild)

| Build                                            | Raw         | gzip -9    |
| ------------------------------------------------ | ----------- | ---------- |
| `@pkmn/sim` 0.10.11, full                        | 6.53 MB     | 1.01 MB    |
| full + `@smogon/calc` 0.12.0 (daily-red's setup) | 7.04 MB     | 1.13 MB    |
| learnsets / legality / text stubbed              | **2.07 MB** | **437 KB** |

- 200 of 200 seeds byte-identical to the full build.
- About 7.6 ms per 3v3 battle (warm, Node).
- The Learnsets stub must be a Proxy returning `{learnset: {}}`; a plain `{}` crashes at load.
- **Learnsets still matter offline:** the content compiler (5.4) runs the _full_ `@pkmn/sim` `TeamValidator` in Node to check move legality, so the runtime never needs them.

### 4.3 Determinism and versioning

- `generate(seed)`: `makeRng(seed)` gives `fork('team')`, which feeds the challenge's team strategy; `fork('battle')` gives four `int(0, 65535)`; `fork('ai')` gives the AI seed. Everything is stored in the Puzzle.
- The Puzzle pins `generatorVersion`, `contentVersion` (pool + trainer + challenge snapshot), `rulesetId`, `modifiers`, and `engineVersion` (`@pkmn/sim@x.y.z`).
- **Engine upgrades:** ship at 00:00 UTC, void in-progress official battles from the old engine with a notice, keep completed results as records, re-pin golden fixtures, and bump `generatorVersion`.
- **Content is append-only:** published pool, trainer and challenge versions are immutable. A change is a new version, with a cut-over date recorded in the challenge schedule. Old versions stay in the bundle for archive dates. Each snapshot is small (a few KB per version).
- **Fair days:** `generate` rejects teams that fail **static, pure** checks in `balance.ts` (an answer to Red's lead, no shared 4x weakness to one of his STAB attacks, at least two physical options against Snorlax, and so on) and retries with `retrySeed`. Simulated balance runs offline only (section 14).

### 4.4 `GameModule` mapping (no engine-core change)

The worker is the only thing that simulates. The module is a pure reducer over worker-produced `TurnRecord`s (`{action, logHash, snapshot, outcome}`), and every restored journal is re-simulated and hash-checked by the worker (`replay_rejected` sends it to `void`). Fields:

- `difficulties: ['medium']`
- `solve`/`isUnique` return trivially on a valid puzzle. The ADR replaces uniqueness with the "fair day" invariant.
- `hint: null` at launch. Coach (section 9) reports usage through the host's hint counter.
- `encode`: `S1|<challenge>|<content v>|<6 set ids>|<lead>|<seed x4>|<ai seed>`, strict regex.
- Moves: `{type:'lead', idx}`, `{type:'start'}` (locks the lead), `{type:'turn', record}`, `{type:'forfeit'}`, `{type:'void', reason}`. `void` is dispatched by the board when the worker rejects a restored journal (`replay_rejected` / `version_mismatch`): the play ends with no result and no streak change, and that day's official battle can't be replayed, matching daily-red's `void`.
- The board owns the worker client and turns worker replies into `onMove({type:'turn', record})`. The host stays in charge of persistence, timers and API calls, as for every other game (`GameBoardProps` in `apps/web/src/games/registry.ts`).

### 4.5 Worker protocol

`init` / `choose` / `replay` / `dispose`, all with `v:1`. Error codes: `illegal_choice`, `replay_rejected`, `engine_crash`, `timeout` (30 s), `version_mismatch`. The AI loops inside the worker until the player has a request again.

### 4.6 AI registry

- **`greedy`** (Red at launch, daily-red parity). Expected damage = mid-roll × accuracy. KO-first with accuracy tie-break. A 12% random status move when nothing is super effective. Forced switch to the Pokémon whose best move scores highest. No voluntary switching.
- **`heuristic`.** Port of the trainer simulator's `Simulation-test-1.ts`:
  - It scores matchups and switches below a threshold; it uses setup moves at full HP in good matchups, and status and weather logic.
  - Replace `fs.readFileSync` with imported JSON (per-gen type charts and move lists) and `prng.sample` with the AI RNG. Drop Dynamax/Tera for older generations.
  - Read the extra request fields the fork patched into Showdown straight from the `Battle` object inside the worker instead.
- **`scripted`** (gimmick trainers with fixed move orders and conditions) and **`random`** (for tests and an easy tier).
- Profiles plus params live on the trainer data. The damage source is `@smogon/calc` (pure, no RNG) or the sim's own formula; spike both in phase 1.

### 4.7 Presentation pipeline

- Protocol, then our own phrasebook (Gen 3 coverage list in section 15), then message events with per-event snapshots, then an animation queue (text speed, reduced motion, skip).
- Unknown protocol lines fall back to a generic line and emit `battle_unknown_protocol` telemetry. The fuzz test requires zero unknown kinds.

---

## 5. Content system (built for easy expansion)

### 5.1 The model

```
Ruleset      gen1 .. gen9 singles (Showdown format + category split + type chart + sprite gen)
Pool         named set collection for a ruleset            e.g. gen3-classic, gen3-legends, gen4-sinnoh
Trainer      who you fight: name, sprite, team, lead policy, AI profile + params, lines
Location     stage: name, background art, palette tokens, ambience (weather visuals), music none
Challenge    the playable thing = trainer + location + pool + ruleset + team strategy + modifiers
             + level + team size + schedule; each challenge = one Encore gameId
Schedule     pure function date -> active challenges (flagship daily, trainer-of-the-week, events)
```

- **One challenge = one `gameId`** (`summit` = the flagship Red challenge, later `summit-lance`, `summit-cynthia`...). Built via `createSummitModule(challenge)`, the same pattern as `createGlyphModule`. Plays, streaks, stats, progress sync, catalogue and leaderboard all work per challenge with no platform changes. A Summit hub page groups them.
- **Team strategies** (pure `(rng, pool, ctx) -> team`): `random-n` (launch), `role-balanced` (picks by roles and type coverage), `draft` (offer 12, player picks 6), `themed` (monotype, a single generation, legends day), `fixed` (event teams).
- **Modifiers** (map to Showdown rules or our own engine options): level override (Little Cup at 5, VGC-style at 50), item clause, starting weather, Inverse Mod, sleep clause, species clause, no items, random sets. Each is listed in the challenge and the puzzle, so it's part of determinism.
- **Lead policy for trainers:** `fixed` (Red: Pikachu), `random-seeded`, or `ai-counter` (picks the best lead into your lead; reveal rules apply).

### 5.2 Authoring format (what you edit)

```
packages/game-summit/content/
  pools/gen3-classic.txt          Showdown export format sets, separated by blank lines, plus a header:
                                  # id: gen3-classic | ruleset: gen3 | version: 1
  trainers/red.ts                 { id:'red', name:'Red', sprite:'red-gen3', ruleset:'gen3',
                                    team: './red.txt', lead:{policy:'fixed', slot:0},
                                    ai:{profile:'greedy'}, lines:{intro:'...', outro:'...'} }
  trainers/red.txt                Red's six in Showdown export format
  locations/mt-silver.ts          { id:'mt-silver', name:'Mt. Silver', stage:'snow-peak', palette:{...} }
  challenges/red-mt-silver.ts     { id:'summit', trainer:'red', location:'mt-silver', pool:'gen3-classic',
                                    teamStrategy:{kind:'random-n', n:6}, level:100, modifiers:[],
                                    schedule:{kind:'daily', from:'2026-11-01'} }
```

- Sets are pasted straight from the Showdown teambuilder or the trainer simulator's `GymLeaderPokemon.txt` format, which is the same `Name @ Item / Ability / EVs / Nature / - Move` syntax.
- Optional set metadata as comments: `# tags: physical, pivot | weight: 1`, used by team strategies.

### 5.3 Adding things

| Task                              | Steps                                                                                                                                                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Add a Pokémon to a pool           | Append a set to `pools/<pool>.txt`, then `npm run summit:content` (validates, freezes the new version, fetches sprites), then commit.                                                                                                                                                                              |
| Add a trainer                     | Add `trainers/<id>.ts` + `<id>.txt`, add a sprite key, and run `summit:content`.                                                                                                                                                                                                                                   |
| Add a location                    | Add `locations/<id>.ts`, plus a stage background (SVG or PNG) and palette tokens.                                                                                                                                                                                                                                  |
| Add a challenge                   | Add `challenges/<id>.ts`, register its catalog entry and beta flag, and its leaderboard appears automatically.                                                                                                                                                                                                     |
| New generation                    | Add a ruleset entry (format id, category split, type chart, sprite gen), a pool, and a mechanics checklist for that generation.                                                                                                                                                                                    |
| Import from the trainer simulator | `npm run summit:import -- "<path>/GymLeaderTeams.json" "<path>/GymLeaderPokemon.txt" --ruleset gen3`. It converts the 155 trainers into draft trainer files and flags anything illegal for the ruleset (for example Choice Scarf, Focus Sash, Fairy moves in Gen 3) for curation. Drafts are never auto-published. |

### 5.4 The content compiler (`npm run summit:content`)

- Parses the export text. **Validates legality with the full `@pkmn/sim` `TeamValidator`** for the ruleset (species generation, learnable moves, abilities, items, EV/IV caps).
- Computes stats and BST for display, and checks that every species, item, ability and move has our own description text, plus a sprite in the manifest.
- **Coverage gate:** any ability, item or move not yet covered by a mechanics fixture is flagged, and CI fails until a fixture exists (section 15).
- **Freezing:** writes `src/generated/<kind>-<id>-v<N>.json`. It refuses to change an existing version; a changed source means a new version, and the challenge schedule gets a cut-over date.
- Emits a human-readable changelog line per new version for "What's new".

---

## 6. Sprite and asset pipeline

- **Where sprites live:** your fork (`cRz-Shadows/pokemon-showdown`) is the simulator server and has no images. The existing simulator frontend hotlinks `play.pokemonshowdown.com/sprites/` with a PokeAPI fallback (`frontend/src/lib/pokemonSprites.ts`).
- Encore's CSP is `img-src 'self' data: blob:`, so **Summit self-hosts** instead of hotlinking.
- **`npm run summit:assets`** (run on your machine; this cloud session's network blocks that host):
  1. Reads every species and trainer referenced by the compiled content.
  2. Resolves paths with `@pkmn/img` (MIT; Showdown's own sprite naming, forme and gender rules) for each enabled style: `gen3` (front), `gen3-back`, `gen3-shiny`, `gen3-back-shiny`, optional `gen3frlg` / `gen3rs`, and later `gen5ani` / `ani` for an animated skin.
  3. Also trainer sprites (`trainers/red-gen3.png` or the closest variant), `itemicons`, `types`, `categories` and party icons.
  4. Fallback chain per sprite: the requested style, then `gen3`, then `gen5`, then `dex`, then the PokeAPI `generation-iii/firered-leafgreen` repo.
  5. Writes to `apps/web/public/summit/sprites/<style>/<id>.png` plus `sprites-manifest.json` (size, style, fallback used, sha256). Only missing files are downloaded, and a 404 fails with the species named.
- **Budget:** Gen 3 PNGs are about 1-3 KB each, so all 386 species × 4 variants is roughly 3-5 MB. That sits in `public/summit/`, outside the JS budget, and is served with immutable caching (add a `_headers` rule like the Kinship library one). Animated GIFs are 10-40 KB each, so only mirror species that are in use.
- **Rendering:** `image-rendering: pixelated`, integer scaling only, sprite size from the manifest (no layout shift), lazy loading with preloads for the lead pair.
- Commit the sprites (deterministic, works offline, no runtime third-party dependency).

---

## 7. Design system for easy iteration (D5)

- **Skins:** `apps/web/src/games/summit/skins/<skin-id>/` with `tokens.css` (all `--summit-*` variables: stage, HP colours, text box, menu, type palette, fonts, radii, motion timings) and an optional `components.ts` that overrides any slot. Launch skin: `encore` (Encore chrome plus a pixel-art stage). Planned: `gba-classic`, `gen5-animated`. A setting picks the skin later; default is per challenge.
- **Slot components** with strict props (pure, no battle logic): `Stage`, `Sprite`, `HpBox`, `PartyPips`, `TextBox`, `MoveMenu`, `MoveInfo`, `SwitchSheet`, `ResultSheet`, `TeamCard`, `TrainerCard`, `LeaderboardRow`, `ReplayScrubber`. Battle state reaches them through `useBattle()` (state, events, actions), so reskinning never touches the engine.
- **Location stages:** each location supplies a background (layered SVG/PNG), a palette override and optional weather overlays. Mt. Silver gets snow, a peak and a night sky.
- **Fixtures gallery:** `/summit/dev/fixtures` (dev-mode only, like `isStubAllowed`) renders every UI state from recorded snapshots: lead pick, every status, a crit, a super-effective hit, a forced switch, Struggle, win/loss/draw, long names, all 18 types, every skin. Design work happens here without playing a battle.
- **Visual regression:** a Playwright snapshot per fixture per skin, so any design change shows as a reviewable diff.
- Tokens follow the Encore rules: no Tailwind inside ui-kit, 44 px targets, `encore-focus-ring`, reduced motion, no long dashes.

---

## 8. Web UI (launch scope)

- **Summit hub** (`/summit`): today's challenge card (Red, Mt. Silver), the countdown to 00:00 UTC, your status, quick links to the leaderboard, archive calendar, practice and how to play. Later challenges appear as more cards.
- **Pre-battle:**
  - Today's six as cards (sprite, types, item, ability with description, stats, moves with type/category/power/accuracy/PP) with "Set as lead".
  - **Red's six with full sets**, plus a **speed check strip** showing who outspeeds whom between your six and his.
  - Buttons: Start battle, and Practice today's six.
- **Battle:**
  - The stage, a 2×2 move grid, and the move info panel: PP, type, category, power, accuracy, an effectiveness label and the **expected damage range %** against the current foe (setting, on by default; the same information for everyone, so it's fair).
  - The POKéMON switch sheet, Give up, and a collapsible log with turn and counts.
  - Keyboard: arrows, Enter, `S`, Esc. Live regions, text HP, reduced motion.
- **Result sheet:**
  - Win/Loss/Draw, two rows of six tiles, Pokémon left, turns, **Battle Score with breakdown**, **"Better than N% of today's players"**, your leaderboard rank, and win streak and day streak.
  - Buttons: Share, View replay, Battle report, Practice today's six.
- **Settings:** text speed, auto-advance, animations, damage ranges, sound, haptics, skin (later).
- **How to play / About:** rules, Gen 3 notes, credits (Showdown engine, sprites), a "not affiliated" note.

---

## 9. Improvements over daily-red (roadmap)

Grouped by theme. **L** = launch, **1.1 / 1.2 / 2** = follow-up releases. Everything is deterministic and works offline, because journals plus seeds rebuild any battle.

### 9.1 Understanding the battle

| #   | Improvement                                                                                                                                                            | Release |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | **Damage range and speed check** in the move panel and pre-battle strip                                                                                                | L       |
| 2   | **Red's full sets visible** (items, abilities, moves)                                                                                                                  | L       |
| 3   | **Replays:** watch any finished battle with a turn scrubber, play/pause and speed controls. Free, because it's the seed plus the journal                               | L       |
| 4   | **Shareable replay links:** `/summit/replay/<encoded puzzle+journal>`, with no server storage. Today's official replays only open after the day closes, so no spoilers | 1.1     |
| 5   | **Battle report:** MVP, damage dealt and taken per Pokémon, KOs, crits and misses, and a "luck meter" (crits, misses and secondary effects compared with expected)     | 1.1     |
| 6   | **Key moment highlights** in the report (the turn that swung it, the biggest hit)                                                                                      | 1.2     |

### 9.2 Practice and learning

| #   | Improvement                                                                                                                            | Release |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 7   | **Practice today's six** on a fresh seed                                                                                               | L       |
| 8   | **Undo turn in practice** (never in official or archive battles)                                                                       | 1.1     |
| 9   | **Sandbox / Free battle:** any 6 from any pool against any trainer, with chosen lead and modifiers (Premium candidate)                 | 1.1     |
| 10  | **Custom set builder** in the sandbox, validated by the same compiler rules (legality data loaded on demand)                           | 2       |
| 11  | **Coach:** pre-battle lead suggestion with reasons (static matchup analysis). Uses the host's hint counter; flagged on the leaderboard | 1.2     |

### 9.3 Modes and challenges (all are challenges: data, not code)

| #   | Improvement                                                                                                              | Release |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ------- |
| 12  | **Trainer roster:** trainer-of-the-week alongside the Red daily, each with its own location, streak and leaderboard      | 1.2     |
| 13  | **Draft daily:** pick 6 from 12 offered                                                                                  | 1.2     |
| 14  | **Weekly twist:** inverse battle, Little Cup, monotype, random sets, starting weather                                    | 1.2     |
| 15  | **Gauntlet:** Elite Four plus champion in sequence, with HP and PP carried over. Weekly, with its own leaderboard        | 2       |
| 16  | **Difficulty tiers** (easy/medium/hard AI profiles) once D6 opens                                                        | 2       |
| 17  | **New generations:** a Gen 1 Kanto challenge (Gen 1 mechanics), and a Gen 4 Sinnoh one (physical/special split per move) | 2       |

### 9.4 Progression and social

| #   | Improvement                                                                                                                                                                                                | Release |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 18  | **Leaderboards** (section 10)                                                                                                                                                                              | L       |
| 19  | **Archive calendar** with win/loss marks and a resume link for unfinished battles                                                                                                                          | L       |
| 20  | **Hall of Fame:** an animation on a win, and a personal gallery of every winning team                                                                                                                      | 1.1     |
| 21  | **Share card image** (canvas: sprites, result, score) alongside the text grid                                                                                                                              | 1.1     |
| 22  | **Badges/achievements:** first win, flawless (6 left), speedrun (8 turns or fewer), no-switch win, comeback (last Pokémon under 10% HP), streak milestones, beat every trainer. Needs a migration plus RLS | 1.2     |
| 23  | **Challenge a friend:** a link to a past date's battle with your score to beat (archive seed)                                                                                                              | 1.1     |
| 24  | **Dex/collection:** species you've used, won with and MVP'd, plus personal usage stats                                                                                                                     | 2       |
| 25  | **Today's battle stats** after you finish: global win rate, lead popularity and win rate per lead, average turns, score distribution                                                                       | 1.1     |

### 9.5 Polish

| #   | Improvement                                                            | Release |
| --- | ---------------------------------------------------------------------- | ------- |
| 26  | Text speed, auto-advance, 2× battle speed, skip animations             | L       |
| 27  | Own sound effects, optional haptics (Vibration API) on hits and faints | 1.1     |
| 28  | Skins (`gba-classic`, `gen5-animated`), plus a sprite style setting    | 1.2     |
| 29  | Rare **cosmetic shiny day**: a deterministic per-day roll, visual only | 1.2     |

---

## 10. Leaderboard design (D8)

### 10.1 Battle Score: one readable number, 0-1000

| Component        | Points                  | Notes                                                                                |
| ---------------- | ----------------------- | ------------------------------------------------------------------------------------ |
| Win              | 500                     | Every win outranks every loss                                                        |
| Pokémon left     | 50 each (max 300)       | The main measure of how well you played                                              |
| Team HP left     | up to 150               | Average remaining HP % across your six × 1.5                                         |
| Pace             | up to 50                | 50 at 6 turns or fewer, minus 2 per extra turn, floored at 0 (0 at 31 turns or more) |
| **Loss**         | 40 per Red KO (max 200) | Losses still place you, always below every win                                       |
| Coach used (1.2) | −25                     | Shown as an icon                                                                     |

- Example: a win with 3 left, 41% average HP and 19 turns gives 500 + 150 + 62 + 24 = **736**.
- The breakdown is shown on the result sheet and on tap in the leaderboard.
- **Ranking:** score descending, then turns ascending, then `completed_at` ascending (first to finish).
- **The server computes the score** from the submitted result fields (bounds-checked, never trusting a client score):
  - won ⇒ `redKos = 6`, `left ≥ 1`, `turns ≥ 6`
  - `0 ≤ hpPermille ≤ 1000`
  - `left ≤ 6`, and the journal length must be consistent with `turns`
- The formula is versioned (`score_v`) so it can be tuned later without mixing versions on one board.

### 10.2 Boards (tabs) and scopes

| Tab                | What it ranks                                     | Columns (easy to read)                                           |
| ------------------ | ------------------------------------------------- | ---------------------------------------------------------------- |
| **Today**          | Official daily per challenge                      | Rank · Player · six pips (●●●○○○ your team left) · Turns · Score |
| **Season**         | Calendar month: sum of daily scores (one per day) | Rank · Player · Days played · Wins · Season points               |
| **Streaks**        | Current and best win streak                       | Rank · Player · Current · Best                                   |
| **All-time**       | Total wins, then average score                    | Rank · Player · Wins · Avg score · Best                          |
| **Trainers** (1.2) | Per-challenge boards for every trainer            | Picker, then the same columns as Today                           |

- **Scopes:** Everyone / Friends (existing `friendships` and `/v1/friends`). Your own row is always pinned, with "Top N%".
- **Date picker** for past days. Tapping a row opens the breakdown, plus **View replay** (only once that day has closed in UTC).
- Guests see the percentile and distribution; ranked entries need a signed-in, opted-in profile (existing `leaderboard_profiles`).
- Empty and early states: "Be the first to beat Red today". There's a distribution chart (score buckets of 50) above the list on the Today tab.

### 10.3 Data (migration plus `policies.sql` RLS plus `test:rls` in the same change)

- **`battle_results`:**
  - Columns: `play_id` PK, `session_id`, `user_id`, `game_id`, `challenge_version`, `date`, `mode`, `outcome`, `left`, `hp_permille`, `turns`, `red_kos`, `score`, `score_v`, `lead_set_id`, `team_set_ids[]`, `journal jsonb`, `engine_version`, `completed_at`.
  - RLS: insert/select only your own session/user rows (`WITH CHECK session_id = app.current_session`). Admin reads go through `withAdminDb`.
- **`leaderboard_battle_daily`:**
  - Columns: `game_id`, `date`, `user_id`, `score`, `turns`, `left`, `hp_permille`, `play_id`, `completed_at`. PK `(game_id, date, user_id)`, rank index `(game_id, date, score desc, turns, completed_at)`.
  - First official completion only. Practice and archive never write here.
  - RLS mirrors `leaderboard_daily` (public select of opted-in, non-hidden profiles).
- **`leaderboard_battle_season`:** a rollup by `(game_id, yyyy_mm, user_id)` updated in the same transaction as the daily insert.
- **`battle_daily_stats`:** `(game_id, date)` counters (plays, wins, score buckets, a lead histogram as jsonb), incremented in the completion transaction. Public select; no user data.
- Streaks reuse `leaderboard_streaks`.

### 10.4 API (extends the existing leaderboard route and contracts in `@encore/shared`)

- **Boards** are added to the existing `leaderboardBoardSchema` (`daily | streak | week | alltime | catalogue | catalogue_stats`): `battle_daily`, `battle_season`, `battle_alltime`. Streaks reuse `streak`.
- Served by the existing `GET /v1/leaderboard/:game?board=&scope=&date=&difficulty=` and `GET /v1/leaderboard/:game/me` handlers in `apps/api/src/routes/leaderboard.ts` / `services/leaderboard.ts`, with no new route family.
- `leaderboardEntrySchema` gains optional `score`, `turns`, `left`, `hpPermille`, `redKos`, `outcome`, `wins`, `daysPlayed`, `seasonPoints`, `avgScore`, `bestScore`. The response gains an optional `month` (`yyyy-mm`) for season boards.
- **Submitting:** `completePlayRequestSchema` and `failPlayBodySchema` both gain an optional `battle: {outcome, left, hpPermille, turns, redKos, leadSetId, teamSetIds, journal, engineVersion}` (zod-bounded; journal at most 10,000 actions).
  - `completePlay` (wins) **and** `failPlay` (losses, draws, forfeits) in `apps/api/src/services/plays.ts` call a new `publishBattleResult(q, …)`, following the `publishDailyResult` pattern.
  - Losses currently publish nothing, so `failPlay` needs this added.
  - `battle_results` is written for every Summit play mode. The leaderboard tables are written only for the first official daily, by signed-in, opted-in users. The existing `MIN_ELAPSED_MS` check applies.
- **New Summit endpoints** (Hono sub-router `/v1/summit`, rate limited like `/v1/plays`):
  - `GET /v1/summit/:game/stats/:date`: aggregates for the percentile and Today's stats. Today's figures are returned only once the caller has a finished official play for the date, or the date has closed.
  - `GET /v1/summit/:game/replay/:playId`: journal and puzzle, only for closed dates and opted-in leaderboard entries.
- Admin: hide an entry with audit `leaderboard.battle.hide`. Document the new endpoints in `docs/cloudflare-rate-limits.md`.

### 10.5 UI

- Extend `apps/web/src/routes/leaderboard.tsx` with a battle board family (it already has Today/Streaks/Week/All-time tabs and scopes).
- `LeaderboardRow` is a skin slot, so pips and sprites follow the skin.
- Mobile: rows show rank, name, pips and score; turns go in the expandable detail.

---

## 11. Encore platform integration

| Area                     | Work                                                                                                                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registry                 | Generate `modules` and `loadGameBoard` entries for every enabled challenge from the challenge registry. The generate worker registers modules only (no sim).                                                                                                                                                             |
| Catalog                  | New family `'pokemon-battle'` with a home section, a `PLAYER_CATALOG` entry per challenge, and beta flag `catalog.summit` while in beta.                                                                                                                                                                                 |
| Game host                | Add adapter branches (restore through worker replay, lost/draw, share, moves = turns, Coach = hints). **First extract a per-game adapter interface** from the 1,845-line `game-host.tsx`, since this is its fourth special case. Check the single-difficulty UI (the `options={[...gameModule.difficulties]}` selector). |
| Plays and streaks        | Existing `/v1/plays`. Forfeit and draw count as `fail`, which resets `current_streak` (ADR 0020 precedent). Day streak is computed client-side.                                                                                                                                                                          |
| Archive                  | Cap at yesterday for Summit challenges, and reject `archive&date=today`.                                                                                                                                                                                                                                                 |
| Practice and catalogue   | Practice today's six, random practice, and a curated "Summit trials" catalogue (`summit-cat-v1-medium-0001`). The Premium endless gate applies; the sandbox (1.1) is a Premium candidate.                                                                                                                                |
| Progress sync            | Journal merge rule: completed beats in-progress, a prefix extension beats its prefix, and divergent journals keep the server copy and void the local one with a notice.                                                                                                                                                  |
| Multi-tab                | `navigator.locks` per `(gameId, date)`; read-only if the Locks API is unavailable.                                                                                                                                                                                                                                       |
| Analytics                | `summit_engine_loaded`, `summit_lead_set`, `summit_battle_start`, `summit_battle_end` (outcome, turns, left, score), `summit_replay_viewed`, `summit_report_viewed`, `summit_replay_rejected`, `summit_worker_error`, `battle_unknown_protocol`. Admin product view: win rate and average score per date.                |
| Daily override           | Reuse the Glyph pattern: `GET /v1/puzzles/:game` returns a staff override's encoded puzzle, and a 404 falls back to client `generate`. In-progress saves are never replaced.                                                                                                                                             |
| Admin                    | `/admin/summit` (1.1): preview the next 30 days of teams with the balance score and simulated win rate, daily override (`summit_daily_overrides`, migration plus RLS), and leaderboard moderation.                                                                                                                       |
| What's new / SEO / legal | `whats-new.json` entries; per-challenge meta and OG image; privacy (new storage keys and the lock); third-party notices (`@pkmn/sim`, `@pkmn/img`, `@smogon/calc`, all MIT, plus a sprite credit).                                                                                                                       |
| Caching                  | Hashed engine chunk under `/assets/*` (immutable) and `public/summit/sprites` immutable. The stale-chunk recovery wraps the worker import too.                                                                                                                                                                           |

---

## 12. Integrity (accepted limits at launch, D10)

- Client-side deterministic sims can be scouted by a technical player, the same as Glyph and Kinship answers.
- Mitigations: practice and archive never share today's official seed; today isn't in the archive; the official battle is append-only and can't be restarted; first completion is final; the server bounds-checks results; replays of the top entries become public after the day closes (social deterrent).
- **Ready to switch on later:** `battle_results.journal` plus `engine_version` are stored, so the API can re-simulate leaderboard entries (paid Workers: about 2 MB more in the bundle and tens of ms of CPU per battle) without any data change.

---

## 13. Performance and budgets

- **Main bundle:** module plus registries plus content snapshot, about 40-80 KB.
- **Engine worker chunk:** about 2.1-2.6 MB raw / 440-600 KB gzip under its own budget (D9).
- **Targets (mid-range Android, 4G):** engine ready in 1.5 s or less (prefetched on hub card hover), turn resolution in 50 ms or less, 60 fps animation, a 100-turn replay in 500 ms or less, battle disposed on unmount.
- **Sprites:** preload the lead pair, lazy-load the rest; about 3-5 MB total on disk but only about 30-60 KB per battle.

---

## 14. Testing

- **Unit (`game-summit`):**
  - `generate` goldens per challenge and content version; many-seed determinism; distribution sanity.
  - `encode`/`decode`; the reducer; journal validation and merge; share variants; stats; `balance.ts`.
  - Score formula table tests, including bounds rejection; stat parity with the sim's `storedStats`.
- **Content compiler:** legality failures reported clearly, frozen-version immutability, coverage gate, sprite manifest completeness.
- **Engine:** golden log hashes for about 20 scripted battles, replay equals live, illegal-choice handling, **differential stubbed vs full** on 200+ seeds.
- **Cross-browser determinism:** Chromium, WebKit, Firefox and Node all produce equal hashes on the same journals.
- **Fuzz (nightly, plus a CI sample):** 10k random-team battles. No throws, ends within the cap, valid HP, one outcome, zero unknown protocol kinds.
- **AI:** crafted-state tests per rule; RNG isolation.
- **Balance report:** `npm run summit:balance -- --days 90`. Bot simulations per date (a ported heuristic player plus the greedy player) with a CSV/PNG report (the trainer simulator's tournament runner and `parseOutput` pattern). CI fails if days fall outside the win-rate floor or ceiling.
- **API:** `test:rls` covering the new tables (cross-tenant deny, own-row writes, public leaderboard select only for opted-in profiles), plus contract tests for the battle payload and score bounds.
- **Web (Playwright, mobile and desktop, axe):**
  - Full scripted win and loss (dev date override), resume mid-battle, forced switch, give up, share, practice not recorded, archive past date with today blocked.
  - The two-tab lock, keyboard-only play, the live region, reduced motion.
  - Leaderboard tabs and scopes; the replay viewer.
  - **Visual snapshots of every fixture per skin.**
- **Release gates:** `npm run check && npm run test:ci && npm run build`, `rules:check`, `ignore:check`, `version:sync --check`. Fix or document the pre-existing failures noted in the Kinship plan.

---

## 15. Gen 3 mechanics checklist (launch content; the compiler coverage gate keeps this in sync as pools grow)

Every item gets a fixture test asserting the engine's protocol output and our text translation:

- **Type/category:** Gen 3 split by type (Ghost/Poison/Normal/Fighting/Ground/Rock/Bug/Flying/Steel physical; Fire/Water/Grass/Electric/Ice/Psychic/Dragon/Dark special). Show category per move in the UI so players see it.
- **Abilities:** Intimidate on entry; Levitate (Ground immunity, including in the effectiveness preview); Volt Absorb (absorbs Electric, heals); Flash Fire (immunity plus boost); Sand Stream (permanent sandstorm in Gen 3, chip damage to non-Rock/Ground/Steel); Swift Swim and Chlorophyll (no effect without weather; show that); Sturdy (Gen 3: only blocks OHKO moves); Static/Effect Spore contact chances; Synchronize (passes burn/paralysis/poison); Natural Cure on switch-out; Marvel Scale; Guts; Pure Power; Clear Body vs Intimidate; Rock Head (Double-Edge has no recoil); Magma Armor; Torrent/Blaze/Overgrow/Swarm (1/3 HP boost); Immunity; Oblivious; Lightning Rod (does nothing in singles).
- **Items:** Leftovers; Light Ball (Gen 3: doubles Pikachu's SpA only); type-boost items (Charcoal, Mystic Water, Magnet, Miracle Seed, Soft Sand, Twisted Spoon: ×1.1 in Gen 3); Chesto Berry with Rest; Sitrus Berry (Gen 3: flat 30 HP).
- **Moves:** Explosion (halves defence in Gen 3; user faints; possible draw); Eruption (power scales with HP); Thunder (70% accuracy, no rain); Rest (2-turn sleep, Chesto wake-up); Recover; Leech Seed (Grass immune); Calm Mind / Swords Dance / Bulk Up boosts and the display; Quick Attack / Mach Punch / Extreme Speed priority; Aerial Ace / Feint Attack never miss; Rock Slide / Crunch / Bite secondary effects (flinch, defence drops); Meteor Mash attack boost chance; Dragon Breath paralysis; Hydro Pump / Fire Blast / Megahorn / Iron Tail accuracy; Giga Drain healing; Brick Break; Sky Uppercut; Silver Wind's all-stat boost; Struggle at 0 PP; PP Ups (max PP ×1.6).
- **Status:** sleep (turn counter), freeze thaw, paralysis (speed quartered in Gen 3, full-para chance), burn (attack halved; Guts exception), poison/toxic, confusion if any move causes it.
- **Field/turn order:** speed ties (PRNG), priority brackets, end-of-turn order (weather, Leftovers, Leech Seed, status), double faints and forced-switch order, the first-turn Intimidate/Sand Stream order when both leads have abilities.

---

## 16. Edge cases

- The player refreshes during the animation queue, after the worker resolved a turn but before the save. **Save the journal before playing animations.** On restore, jump to the end state and show the last few messages.
- The worker crashes mid-battle. Show an error with "Reload battle", which replays the journal. After three failures in a row, show a "Report a problem" link to contact and offer a practice fallback.
- The engine chunk 404s after a deploy. Reuse the stale-chunk reload path.
- A daily battle starts at 23:59 UTC and finishes after midnight. The result stays on its start date (the journal's `date`); the next daily is available straight away. The streak counts the start date.
- A battle is started yesterday and never finished. It shows as unfinished in the archive for that date and can be resumed there as an archive play. The streak follows Encore's existing archive rules. **Not** counted as a daily loss unless it was forfeited (matching daily-red's `void` behaviour).
- Two devices offline both play the official battle. The merge rule picks the server copy and voids the other (section 11, progress sync).
- A guest plays and then signs in. Guest progress is claimed once (`/v1/auth/claim`), including the in-progress journal.
- **Clock skew.** The client's UTC date decides "today". It could be manipulated to play tomorrow early, which is the same exposure every Encore daily already has. The server's `startPlay` records the date.
- Private mode or blocked IndexedDB. Play still works in memory, and the UI warns that progress won't survive a reload.
- Old browsers without module workers. Show "This browser can't run the battle engine". Check the analytics share of such browsers.
- Very long battles (stall). The turn cap (section 3.5) and a log panel that virtualises long logs.
- Lead changed after the battle starts. That's rejected by the reducer (phase check).
- **Struggle**: there's only the Struggle button. Forced switch: no cancel, no give-up, until a switch is chosen.
- **Draw** by Explosion on the last battler. The tie result path and the "draw" share variant.
- Screen readers during fast text speed. The live region coalesces queued messages so announcements aren't dropped.
- Locale. Numbers and dates are formatted with Encore's existing helpers. Text is English only (Encore is English only today).

---

## 17. Phases and checklist

Prompt mapping (`encore-summit-build-prompts.md`): P0 = S0, P1 = S1, P2 = S2-S5, P3 = S6-S7, P4 = S8-S9, P5-P6 = S10, v1.1 = S11, v1.2 = S12, v2 = S13.

**P0: Docs and content (week 1)**

- [x] ADR 0024 "Pokémon battle family": engine, worker authority, the fair-day invariant, the input exception (native buttons and keyboard, like Glyph/Kinship), UTC, the engine upgrade policy, integrity limits.
- [x] ADR 0003 addendum (D1-B), the `CLAUDE.md` IP line plus `rules:sync`, and `encore-summit-spec.md`.
- [x] Curate `gen3-classic` pool v1 (about 36 sets) and Red v1. Write our own ability, item and move descriptions.

**P1: `@encore/battle-engine`**

- [x] Pinned `@pkmn/sim`, the stub Vite plugin, worker plus client, seeds, log hashing, the format builder, greedy AI, the damage-source spike.
- [x] Differential, golden and replay tests; the size budget split; dev-only Node timing script.
- [ ] Timing on a mid-range Android device (release performance gate).

**P2: `@encore/game-summit` plus the content system**

- [x] Registries (ruleset, pool, trainer, location, challenge, schedule, team strategy, modifier).
- [x] `summit:content` compiler with validator, freezing and coverage gate. `summit:import` drafts from the trainer simulator.
- [x] `summit:assets` sprite sync plus manifest (S3).
- [x] Module factory, generate plus balance, encode, reducer, journal, share, stats, score.
- [x] Phrasebook plus fuzz; mechanics fixtures (section 15).

**P3: UI plus the skin system**

- [x] `useBattle` hook, slot components, the `encore` skin, the Mt. Silver stage, hub, pre-battle with speed strip, battle with damage ranges, switch sheet, result sheet with score, replay viewer, settings, how to play.
- [x] Fixtures gallery plus visual snapshots.

**P4: Platform plus leaderboard**

- [x] Game-host adapter extraction, registry/catalog/beta flag, archive cap, practice, progress-sync merge, locks, analytics.
- [x] Migration plus RLS (`battle_results`, `leaderboard_battle_daily`, `_season`, `battle_daily_stats`), `publishBattleResult`, endpoints, the leaderboard UI, percentile.

**P5: Balance and QA**

- [ ] Balance report and thresholds, 10k fuzz, cross-browser determinism, e2e/a11y/visual, perf on a real phone.

**P6: Launch**

- [ ] Beta on staging, production beta for about 2 weeks watching win rate, errors and unknown protocol lines, then public, plus What's new.

**v1.1:** shareable replays, battle report, undo in practice, sandbox, Hall of Fame, share card, challenge a friend, today's stats, sounds and haptics, admin preview and override.
**v1.2:** trainer-of-the-week roster (`heuristic` AI port), draft daily, weekly twists, Coach, badges, skins and sprite styles, shiny day.
**v2:** gauntlet, difficulty tiers, Gen 1 and Gen 4 challenges, custom set builder, dex/collection, optional server verification. Done in S13 (notes below); the verify engine is the owner's to deploy.

---

## 18. Risks

| Risk                                     | Mitigation                                                                                                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine upgrade changes outcomes          | Exact pin, upgrade at 00:00 UTC, void in-progress battles, re-pin fixtures                                                                                       |
| Unwinnable or trivial days               | Static checks in `generate`, the balance report, the admin preview and override, telemetry                                                                       |
| Bundle and mobile performance            | Stubbed data, lazy worker, prefetch, separate budget, measured in P1                                                                                             |
| Translator gaps as content grows         | Coverage gate in the compiler, fuzz with zero unknown kinds, fallback plus telemetry                                                                             |
| Content drift breaking old archive dates | Append-only frozen versions plus a schedule cut-over                                                                                                             |
| Leaderboard abuse                        | Server-side score from bounded fields, first official completion only, stored journals (verification can be added later), moderation, public replays after close |
| game-host complexity                     | Extract the adapter interface first                                                                                                                              |
| Showdown sprite paths change             | Sprites are mirrored and committed with a manifest, so there's no runtime dependency                                                                             |

---

## 19. Docs to update in the same change

`README.md`, `docs/index.md`, ADR 0024 plus the 0003 addendum, `encore-summit-spec.md`, `packages/battle-engine/README.md`, `packages/game-summit/README.md` (including "how to add a Pokémon, trainer, location or challenge"), `CLAUDE.md`/`AGENTS.md` plus `rules:sync`, `.cursor/rules/encore-db.mdc` and `packages/db/README.md` (new tables), a changeset, `whats-new.json`, `docs/cloudflare-rate-limits.md` (new endpoints).

## 20. Implementation reference (codebase touchpoints)

| Concern            | Where / how                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace packages | `packages/battle-engine`, `packages/game-summit` (with `package.json` `"name": "@encore/…"`, `tsconfig.json`, `vitest.config.ts`, README, `src/index.ts` barrel). Add both to the root `tsconfig.json` references and the root `vitest.config.ts` projects.                                                                                                                                               |
| Vite aliases       | `apps/web/vite.config.ts` `resolve.alias` maps `@encore/*` to `src/index.ts`. Add `@encore/battle-engine` and `@encore/game-summit`, plus `worker: { format: 'es', plugins: () => [summitEngineStub()] }` so the stub plugin only touches the worker bundle.                                                                                                                                              |
| Worker creation    | `new Worker(new URL('@encore/battle-engine/worker', import.meta.url), { type: 'module' })`. Name the chunk `battle-engine-[hash].js` (`worker.rollupOptions.output.entryFileNames`) so `size.mjs` can budget it separately.                                                                                                                                                                               |
| Lint               | `eslint.config.js` `deterministicNoRandom.files`: add `packages/battle-engine/**/*.{ts,tsx}`. Exclude `build/` and `scripts/` there (Node tooling), as `packages/*/scripts/**` already is.                                                                                                                                                                                                                |
| Size               | `scripts/size.mjs`: skip `battle-engine-*.js` in the main total, and add a second check (2.6 MB raw / 600 KB gzip).                                                                                                                                                                                                                                                                                       |
| Registry           | `apps/web/src/games/registry.ts`: `modules`, `ensureGamesRegistered`, `loadGameBoard` (`import('./summit/summit-board.js')`), `PLAYER_CATALOG`, `CatalogFamily`, and `isGridLogicGame` (exclude Summit ids). `apps/web/src/workers/generate.worker.ts` `modules`.                                                                                                                                         |
| Beta flag          | `packages/shared/src/beta.ts` `BETA_FLAGS`: `{ id: 'catalog.summit', description: 'Summit Pokémon battle daily', status: 'beta' }`.                                                                                                                                                                                                                                                                       |
| Host               | `apps/web/src/routes/game-host.tsx` (adapter branches beside `isKinship` / `isGlyph`); `routes/archive-list.tsx` (cap for Summit); `routes/leaderboard.tsx` (battle boards).                                                                                                                                                                                                                              |
| Intro              | `apps/web/src/games/game-intros.tsx` `INTROS.summit` (familiar line, 4 steps, a `SummitDiagram`).                                                                                                                                                                                                                                                                                                         |
| Prefs              | `apps/web/src/lib/game-prefs.ts`: add a separate `summitPrefsSchema` (textSpeed, autoAdvance, animations, damageRanges, sound, haptics, skin) with `loadSummitPrefs` / `saveSummitPrefs`. Don't reuse `ZipPrefs`.                                                                                                                                                                                         |
| Saves              | `apps/web/src/lib/play-state-db.ts` keys (`dailyPlayStateKey(gameId, date, 'medium')`); `lib/progress-sync.ts` (add the journal merge rule for Summit ids).                                                                                                                                                                                                                                               |
| Analytics          | `track(name, props)` from `apps/web/src/lib/analytics.ts`.                                                                                                                                                                                                                                                                                                                                                |
| Contracts          | `packages/shared/src/contracts/index.ts` (play bodies, leaderboard boards and entries, Summit stats and replay DTOs) plus `contracts.test.ts`.                                                                                                                                                                                                                                                            |
| API                | `apps/api/src/services/plays.ts` (`completePlay`, `failPlay`), `services/leaderboard.ts` (`publishBattleResult`, list queries), `routes/leaderboard.ts`, new `routes/summit.ts` mounted in `apps/api/src/index.ts`.                                                                                                                                                                                       |
| DB                 | `packages/db/src/schema/leaderboard.ts` (`leaderboard_battle_daily`, `leaderboard_battle_season`), new `schema/summit.ts` (`battle_results`, `battle_daily_stats`, later `summit_daily_overrides`), migration `packages/db/migrations/0016_summit_battle.sql` via `npm run db:generate`, policies in `packages/db/sql/rls/policies.sql`, docs in `packages/db/README.md` + `.cursor/rules/encore-db.mdc`. |
| Catalogue          | `scripts/summit-catalogue.mjs` writes `apps/web/public/catalogues/summit-v1.json` (Kinship script pattern: token `summit-cat-v1-medium-NNNN`, `practiceSeed('summit', token)`).                                                                                                                                                                                                                           |
| Static assets      | `apps/web/public/summit/sprites/**` plus `sprites-manifest.json`. `apps/web/public/_headers`: `/summit/sprites/*` → `Cache-Control: public, max-age=31536000, immutable`.                                                                                                                                                                                                                                 |
| Root scripts       | `summit:content`, `summit:assets`, `summit:import`, `summit:catalogue`, `summit:balance`, `summit:fuzz`. Each builds its dependencies first, like `kinship:catalogue`.                                                                                                                                                                                                                                    |
| E2E                | `e2e/game-summit.spec.ts`, `e2e/leaderboard-summit.spec.ts`, plus fixtures in `e2e/visual.spec.ts`. Pin the date with Playwright `page.clock` (UTC).                                                                                                                                                                                                                                                      |
| Docs               | Section 19, plus `docs/summit-build-plan.md` (this file) and `encore-summit-build-prompts.md`.                                                                                                                                                                                                                                                                                                            |

---

## Appendix A: launch content v1 (to paste into `content/`; the compiler validates legality)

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

**Mechanics this content adds to section 15** (fixture required, because the coverage gate enforces it): Choice Band lock, Spikes plus Rapid Spin, Roar forced switch (drag), Pursuit on switch, Focus Punch (fails if hit), Fake Out (first turn only), Protect, Substitute, Haze, Reflect / Light Screen, Trace, Water Absorb, Keen Eye, Inner Focus (flinch immunity), Truant (not in v1), Soft-Boiled / Moonlight / Morning Sun (Gen 3 weather scaling), Curse (non-Ghost), Spore / Hypnosis / Sleep Powder, Thunder Wave, Toxic, Confuse Ray, Seismic Toss, Dragon Dance, Agility, Rain Dance with Swift Swim, Sand Stream chip, Explosion (Gen 3 defence halving, user faints, possible draw).

### A.3 Location and challenge v1

- `locations/mt-silver.ts`: name "Mt. Silver", stage `snow-peak` (night sky, snow layers, light snowfall overlay disabled under reduced motion).
- `challenges/red-mt-silver.ts`: `id: 'summit'`, trainer `red`, location `mt-silver`, pool `gen3-classic@1`, team strategy `random-n` (n = 6) plus the `balance.ts` checks, level 100, modifiers `[]`, schedule daily from the launch date.

### A.4 Own text needed before launch (written in P2)

- Short descriptions for every ability (about 30), item (about 8) and move (about 75) in v1, in Encore voice, Gen 3 behaviour, no long dashes. Example: "Levitate: Ground moves miss this Pokémon."
- Red's lines: intro "...", outro "...". Location blurb. How-to-play steps.

---

Sources: [daily-red.com](https://daily-red.com) (live bundle teardown, 13 Oct 2026), [Showdown sprite index](https://play.pokemonshowdown.com/sprites/), [@pkmn/sim](https://www.npmjs.com/package/@pkmn/sim), [@pkmn/img](https://www.npmjs.com/package/@pkmn/img), [@smogon/calc](https://www.npmjs.com/package/@smogon/calc), Pokémon Trainer Tournament Simulator (local: `Simulation-test-1.ts`, `GymLeaderTeams.json`, `pokemonSprites.ts`), Encore ADRs 0003, 0016, 0017, 0020, 0022.

## S1 engine verification (2026-10-13)

`@encore/battle-engine` is implemented locally with exact `@pkmn/sim@0.10.11`, isolated battle/AI seeds, Gen 1-9 singles formats, versioned worker RPC, transactional journal replay, JSON snapshots and canonical protocol hashes. The public barrel does not import the simulator. No Summit pool, trainer, GameModule, renderer, API endpoint, migration or release announcement is added by S1.

The shipped damage source is the simulator formula on detached copies. An independent `@smogon/calc@0.12.0` development prototype remains for comparison. Gen 3 tests cover the type split, items, abilities, status, boosts, weather, fixed damage, Explosion and absorptions, plus live-state/RNG isolation. This is scoped parity coverage, not proof for every move in all generations. The exact pin needs `Item Clause = 1` and has no built-in Inverse Mod, so the adapter supplies a deterministic inverse rule with runtime/replay tests.

The serializer uses constructor names for references and retains live log/set references. Production minification therefore preserves names, and forecasts clone serialized state per endpoint roll. Winning side identity is captured independently of display names. Twenty complete scripted journals are pinned in `src/__fixtures__/goldens.json`; regeneration requires an explicit `--update` and review. The final fixtures exclude forecast-only log events.

Measured browser ESM worker bundles (esbuild 0.25.12, minified with `keepNames`, gzip level 9):

- Full native: **6,543,209 bytes raw / 1,015,251 bytes gzip**.
- Selected stripped native: **2,045,532 bytes raw / 434,949 bytes gzip**.
- Stripped calculator prototype: **2,564,011 bytes raw / 555,310 bytes gzip**.

`npm run summit:engine:bench` builds dependencies first and prints init and per-turn engine work. On Node 22.12.0, 20 scripted 3v3 battles produced 226 turns/260 actions: init mean **1.58 ms**, p95 **16.34 ms**; per-turn mean **8.24 ms**, p95 **16.82 ms**. Forced-switch work is accumulated into its engine turn. Module import, network, rendering and player thinking time are excluded. Android/cold worker readiness and cross-browser determinism remain later release checks.

Final validation:

- `npm run check` **passes**: root typecheck, lint (nine existing warnings, no errors), whole-repository formatting, **80 test files / 367 passed / 3 skipped**, and size. This includes **34 battle-engine tests**, the 20 pinned live/replay journals, 200 minified full-versus-stripped seeded legal battles, AI rules/isolation, forced switches/double faint/turn cap, worker errors/watchdog, import boundary and the actual web Vite worker build.
- `npm run build` passes across **19 workspaces**; the final package is also rebuilt by the benchmark. Main web assets are **2,079 KB / 2,200 KB**. No battle chunk is requested by the app yet because the Summit renderer is not built; the dedicated Vite integration test proves lazy worker naming, stripping and both engine size limits, while preserving other workers' main-budget accounting.
- `npm run test:rls` passes **all 11 tests**. `rules:check`, `ignore:check` and `version:sync:check` pass.
- `npm run test:ci` is **not green**: its coverage run hits the previously documented Stitch 5-second waypoint-floor timeout (all battle-engine tests in that run pass). The Stitch test passes in isolation and in the final ordinary unit suite. The independent accessibility run still fails all four `/stub` checks because the existing Stub puzzle board never appears, as recorded in the Kinship plan. Aggregate e2e/visual stages are not certified by S1.

The [package README](../packages/battle-engine/README.md) documents the API, worker protocol, stub rationale, damage-source choice, budgets and engine-upgrade policy. A changeset and workspace/typecheck/test/lint/Vite/size wiring are included. Existing Kinship source changes are preserved.

## S2 content system (2026-10-13)

`@encore/game-summit` holds the content layer only (no `GameModule`). The browser entry exports zod schemas, the gen1-gen9 ruleset registry, the pure schedule resolver, the team strategy registry (`random-n` implemented; `role-balanced`, `draft`, `themed` and `fixed` declared and throwing) and loaders over frozen snapshots. `@encore/game-summit/node` holds the compiler driver, the full `@pkmn/sim@0.10.11` dex/`TeamValidator` adapter and the trainer importer; a lint rule and a boundary test keep the simulator out of the browser entry.

- `npm run summit:content` froze `pool-gen3-classic-v1`, `trainer-red-v1`, `location-mt-silver-v1` and `challenge-summit-v1` (schedule: daily from 2026-11-01, the assumed launch date). Re-running is a no-op; `--check` fails CI when generated output is stale; a changed source with the same version is refused.
- **Legality:** all 36 Appendix A pool sets and Red's six pass the Gen 3 validator (`gen3customgame@@@Obtainable`) unchanged, so no moves were substituted.
- **Text:** own Gen 3 descriptions for 42 species, 26 abilities, 7 items and 66 moves (`content/text/gen3/`).
- **Coverage gate:** the 99 abilities, items and moves are seeded `pending` in `src/mechanics-coverage.json` (a warning until S5 sets `pendingSeverity` to `error`).
- **Import:** `summit:import` on the trainer simulator's "Trainer Tournament 3" files produced 155 drafts, 147 with Gen 3 problems flagged (for example Eviolite, Choice Scarf, Stone Edge, post-Gen 3 species).
- Stats are computed with a pure Gen 3+ formula, checked against the simulator's stored stats for every frozen set. Gen 1-2 stat calculation is not implemented yet.

## S3 sprite pipeline (2026-10-13)

`npm run summit:assets` (core in `@encore/game-summit/node`) mirrored **197 files, about 130 KB**, with **no fallbacks needed**: 42 species x 4 Gen 3 styles (`gen3`, `gen3-back`, `gen3-shiny`, `gen3-back-shiny`, 96x96), `red-gen3` (80x80), 7 item icons, 18 type badges (17 Gen 3 types plus `???` for Curse) and 3 category badges. Files and `sprites-manifest.json` are committed under `apps/web/public/summit/sprites/`; `/summit/sprites/*` is cached for a year as immutable.

- Showdown's individual item icons use kebab-case names (`itemicons/choice-band.png`); the id spelling 404s for several items, so the chain tries kebab-case, then the id, then PokeAPI's item sprites.
- `@pkmn/img` already maps unavailable styles (for example FRLG backs) to `gen3`; that shows up as `fallbackFrom` on the entry. A trial run with `--styles gen3frlg,gen5ani` added 336 files with 134 such fallbacks (not committed).
- The manifest keeps a byte-identical package copy (`src/generated/sprites-manifest.json`, tested) so `spriteFor` knows sizes synchronously; the package cannot import from `apps/web`.
- `summit:content` gained the sprite gate (default style per species, `trainers` entry per trainer), so the order for new content is `summit:assets`, then `summit:content`. The section 5.3 note that `summit:content` "fetches sprites" is superseded by this split.
- Credits for About/Terms ship as `SUMMIT_CREDITS` with the not-affiliated notice.

## S4 game module (2026-10-13)

`createSummitModule(challengeId)` / `summitGameModule` implement the Encore `GameModule` with no simulator import, registered in the generate worker only. Details are in the [package README](../packages/game-summit/README.md#game-module).

- **Decisions:** `contentVersion` is the challenge version (it pins pool, trainer and location), so the `S1` string decodes to a full puzzle. The challenge version is resolved per date (live version; earliest before launch; latest for dateless practice). `defaultLead` is 0. Draws and forfeits are failures; voids are neither solved nor failed. `turns` in results is Showdown's final turn number, and the journal-length bound is `turns - 1` to `turns + 5`, matching the S1 fixtures (records = turns + forced switches).
- **Fair-day checks** are the five static checks in `balance.ts` (weights 30/25/20/15/10). Random teams pass about 72% of the time on the first attempt; the 32-attempt fallback was never needed across 5,000 seeds. Generation costs about 0.05 ms.
- **Bundle:** the generate worker grows by about 56 KB (main budget **2,169 KB / 2,200 KB**). Runtime code avoids zod (frozen files are schema-checked by the compiler and tests), descriptions live in a separate `summitText` registry, and the package is `"sideEffects": false`. About 31 KB of headroom is left for the S6-S7 UI, so the main budget needs attention before then. Importing the battle-engine barrel also makes Vite emit the lazy `battle-engine-*` chunk (2.06 MB / 438 KB gzip, within its own budget); nothing loads it yet.
- **Catalogue:** `summit:catalogue` wrote 100 trials (tokens 0004-0137).
- **Goldens:** the first ten launch days are pinned in `generate.test.ts`.

## S5 text, mechanics fixtures and fuzz (2026-10-14)

- **Phrasebook:** `createTranslator` in `packages/game-summit/src/text/translate.ts` (own wording; exact HP for the player, percentages for "Red's ..."; `snapshotDelta` per message; unknown kinds -> generic line plus `onUnknown`). Gen 3 quirks found while building it: the log keeps `|debug|` lines; Levitate prints a bare `-immune` (no ability tag), so the text is "It doesn't affect Gengar..."; Natural Cure is `[silent]`; a second-turn Fake Out only emits a `-hint` (shown as "But it failed!"); starting weather appears after `|turn|1`.
- **Mechanics fixtures:** 77 definitions in `packages/battle-engine/src/__fixtures__/mechanics/` cover all 99 v1 coverage keys plus `move:rest`, `move:struggle`, `item:chestoberry` and `item:sitrusberry`. Invisible effects are proven with same-seed variants or ratios (Pure Power about 2x, Choice Band 1.5x and the move lock, Light Ball 2x special only, type items 1.1x, Marvel Scale, Guts, burn halving, pinch abilities at 1/3 HP, Rock Head no recoil, Inner Focus no flinch). Gen 3 rules confirmed: Explosion's double KO is a draw (`|tie`), Rest sleeps exactly two turns, Sitrus heals a flat 30, sleep lasts 1-4 turns of `cant`, paralysis quarters Speed.
- **Coverage gate:** `mechanics-coverage.json` is now 103 entries, all `covered`, with `pendingSeverity: "error"`.
- **Fuzz:** `npm run summit:fuzz` (worker threads). 500 battles take about 37 s on 8 workers. The full run (2026-10-14, 8 workers, 10 minutes): **10,000 battles, 0 failures, 0 unknown protocol kinds**; 1,733 won, 8,256 lost, 11 draws; 17.2 turns on average, 132 at most. Bots win only about 17% against greedy Red, which is S10's balance work.
- **CI:** `.github/workflows/ci.yml` gains a nightly schedule (03:00 UTC) and `workflow_dispatch`; the new `summit-fuzz` job runs 500 battles on pushes and pull requests and 10,000 nightly. The existing jobs skip scheduled runs.

## S6 web foundation (2026-10-14)

`apps/web/src/games/summit/` (see its [README](../apps/web/src/games/summit/README.md)): `useBattle` (lazy worker with prefetch, restore by journal replay with every hash, void on `replay_rejected` / `version_mismatch`, 300 ms Waiting, reload and a report link after three failures, dispose on unmount, `navigator.locks` per official battle with read-only fallback), `useMessageQueue` (text speed, auto-advance, skip, whole-batch live-region announcements), the pure slot components, the skin registry with the `encore` token sheet and our own 18-type palette, the Mt. Silver stage (layered SVG plus a snowfall overlay hidden under reduced motion) and `summitPrefsSchema`.

- **Fixtures gallery:** `/summit/dev/fixtures` exists only in Vite dev (`import.meta.env.DEV`), so production builds drop it and its 264 KB of recorded fixtures (main bundle **2,170 KB / 2,200 KB**). `npm run summit:ui-fixtures` records 21 states from real seeded battles (Struggle, long names and void are marked synthetic).
- **Visual snapshots:** 42 baselines (21 fixtures x 1 skin x mobile and desktop), Windows (`-win32`) like the existing stub baseline, stable across reruns.
- **Tests:** 21 new web unit tests (`useBattle` with a mocked worker: restore, void, crash and report link, start, choose saving before animating, Waiting, forfeit, dispose, lock held/taken/unsupported/practice; the message queue; the view reducer; prefs). `createTranslator` gained `prime()` so the first message after a restore can state the HP lost.
- **Decisions:** turn markers go to the log, not the text box; sprites use integer scale 1 below 40rem and 2 above; sheets and the active pair load sprites eagerly (lazy images inside a scrolling dialog never loaded).

## S7 gameplay UI (2026-10-14)

`SummitBoard` (`apps/web/src/games/summit/summit-board.tsx`) implements `GameBoardProps` with four states: the hub (challenge card with Red's sprite, local-time countdown to 00:00 UTC, status, links, how to play, engine prefetch on hover/focus), pre-battle (six team cards, Red's full sets, speed check strip, Set as lead, Start battle, Practice today's six), the battle panel and the result sheet with a local replay viewer. See the [web README](../apps/web/src/games/summit/README.md).

- **Registration:** Summit loads on demand: `LAZY_MODULES` in `games/registry.ts` and in the generate worker import `@encore/game-summit` only when a `summit*` id is requested. It also adds `loadGameBoard`, the `pokemon-battle` catalog family (home section plus lede), a beta `PLAYER_CATALOG` entry behind `catalog.summit` (added to `BETA_FLAGS`), and makes `isGridLogicGame` exclude Summit. `game-host.tsx` gives Summit its own shell (mode nav, streak, settings) and skips the grid victory sheet. `summit-settings.tsx` and `INTROS.summit` (with `SummitDiagram`) complete the set.
- **Damage ranges:** `@encore/battle-engine` gained `setup.forecast` and `Resolution.forecast` (see its README). Forecasts are computed in the worker on detached copies and never affect the log hash.
- **Keyboard:** arrows move in the 2x2 menu, Enter or Space picks, S opens the switch sheet, Esc closes sheets (a forced switch cannot be cancelled), and Enter advances text. Give up uses an `alertdialog` (daily counts as a loss, practice records nothing).
- **Bundle decision:** Summit's lazy chunks (`summit-board-*`, `summit-content-*`) get their own budget in `scripts/size.mjs` (**350 KB raw / 110 KB gzip**; now 241 KB / 68 KB), like the battle-engine budget (D9), and are excluded from the main total. Main is **2,122 KB / 2,200 KB**. Rollup only names these chunks (`chunkFileNames`); `manualChunks` was tried and rejected, because forcing modules together defeated tree-shaking and pulled zod in. The dynamic imports destructure `summitGameModule` so Rollup can drop unused barrel exports, and `toEngineModifier` moved to the zod-free `registry/refs.ts`, so no Summit chunk contains zod or the content schemas.
- **Tests:** Playwright `e2e/game-summit.spec.ts` (mobile and desktop): the hub, a full practice battle plus replay, keyboard-only play, the S/Esc switch sheet, give up, and axe on the hub, pre-battle and battle. To meet 4.5:1 contrast with white text, the type palette was darkened. Unit tests: `summit-helpers.test.ts` (countdown, speed order, seen slots, log grouping), `forecast.test.ts` in battle-engine.
- **Deferred:** the percentile and rank slots render empty until S9. Daily streaks on the result sheet come from S8's play records (the sheet shows none yet).
- **Gates (2026-10-14):** typecheck, lint (no new warnings), `lint:dashes`, build, size, `rules:check`, `ignore:check` and `version:sync --check` pass. Summit e2e is 12/12 and Summit visual is 42/42. Pre-existing on this checkout: `format:check` flags 10 untouched files that are checked out with CRLF (`core.autocrlf=true`), and 10 `game-prefs` unit tests fail under the machine's Node 26 (its built-in `localStorage`; `.nvmrc` pins 22). Every other unit test passes (851).

## S8 platform integration (2026-10-14)

- **Host adapters.** `routes/game-host.tsx` now asks a per-game `GameHostAdapter` (`apps/web/src/routes/host-adapters/`) for difficulty defaults, storage keys and fallback keys, restore validation and state preparation, a custom puzzle source, move and hint counters, when the play starts, completion extras, the result model (`ownsResult`, `resultProps`), share text, rejected-move reasons and sounds, catalogue and Next behaviour, difficulty navigation, a pinned daily date and blocked routes. Kinship, Glyph and the grid validators moved over unchanged; Summit is the fourth adapter. Hooks that need a lazily loaded package come from `adapter.load()`, merged once the game module loads (Summit's live in `apps/web/src/games/summit/host-adapter.ts`), so the main bundle does not grow. Presentation branches (shell chrome, how-to copy, undo) stay in the host.
- **Plays.** The play starts at Start battle (`playStarted`), completes on a win and fails on a loss, draw or give up (resetting the daily streak; archive and practice never touch it); a void posts nothing. Finished plays send `battle` (`battleResultPayloadSchema` in `@encore/shared`: journal, outcome, turns, left, score, forfeited, switches, engine and content versions), accepted and ignored by the API until S9. Summit has no timer, so elapsed time is wall-clock time since Start battle (the API's 3-second minimum for daily wins applies).
- **Day boundary.** The daily date is pinned for Summit while a battle is in progress (`pinDailyDate`, `canRollDate` at the lead pick), so a battle started at 23:59 UTC keeps its date.
- **Practice and catalogue.** `?today=YYYY-MM-DD` practices that day's six on fresh seeds (`practiceToday` with `practiceSeed(game, `${date}:${token}`)`, its own save slot); curated "Summit trials" (`summit-v1`, `summit-cat-v1-medium-NNNN`) play the stored encoded puzzle and count toward catalogue progress; the result sheet offers "New practice battle".
- **Archive.** `/summit/archive` is a month calendar of past days with W/L/D/void/unfinished marks from local saves and resume links; today and later are locked, and the host refuses `/summit/d/<today>` (`blockedReason`). An unfinished daily resumes there as an archive play (`fallbackKeys` + `adoptFallback`).
- **Sync and claim.** Saves now keep `date` and `seed` through the server (`playStatePayloadSchema`), so dated saves restore on other devices (this affected every game). Summit keys are merged with `mergeJournals` before upload; when the account copy wins, the local copy is replaced, not uploaded, and divergent battles show a reload notice. `computePlayProgressScore` scores Summit saves like `summitProgressScore` (parity test). Guest journals reach the account through the post-sign-in sync that follows the claim (tested).
- **Locks.** A tab that finds the lock taken now queues for it and takes over when the other tab closes. This also fixes React StrictMode's dev remount, which previously left the only tab read-only. The pre-battle screen shows the read-only notice too.
- **Overrides.** `GET /v1/puzzles/:game` serves Summit ids from `daily_index` (staff rows) and 404s otherwise, so the client generates; practice is never served from the pool. The `summit_daily_overrides` table and admin UI remain 1.1 work.
- **Recovery.** `BattleClient` reports `engine_unavailable` when the worker script never loads; the board reloads once for fresh chunks, as game boards do, and the Summit module import gets the same recovery.
- **Analytics.** `summit_engine_loaded`, `summit_lead_set`, `summit_battle_start`, `summit_battle_end`, `summit_replay_viewed`, `summit_report_viewed`, `summit_replay_rejected`, `summit_worker_error` and `battle_unknown_protocol` (deduped per session) are in `ANALYTICS_EVENT_NAMES`.
- **Notices.** Hub "About Summit" and the Terms page show the not-affiliated notice and credits (lazy `summit-credits.tsx`); Privacy lists the IndexedDB saves, `encore:summit-prefs` and the tab lock.
- **Bundle.** Main is **2,131 KB / 2,200 KB**. Summit files (`summit-board`, `summit-content`, `summit-ui` for shared web modules and the stylesheet, `summit-archive`, `summit-credits`) are **258 KB raw / 75 KB gzip** of their budget. Rollup only tree-shakes the Summit dynamic import in the `import(...).then(({ name }) => ...)` shape; wrapping it in a helper pulled the whole barrel and zod back in, so stale-chunk recovery hangs off `.catch` instead.
- **Tests.** Unit: host adapters (15), Summit sync merge (divergent, extension, guest claim), progress score parity, platform helpers, archive marks, engine fault recovery, lock queueing and the StrictMode remount, contracts. Playwright (`e2e/game-summit.spec.ts`, mobile and desktop, `page.clock` pinned UTC, session and plays mocked in the browser): scripted daily loss (2026-11-02) and win (2026-11-19 since the S10 daily index; 2026-11-21 before) with their play records, exact resume after reload, forced switch without cancel, practice never recording a daily, archive past day plus today blocked plus axe, a second tab read-only, a tampered save voided, and play continuing offline.
- **Existing e2e after the refactor:** 98 passed and 2 skipped (the streak checks, which need `DATABASE_URL` in the test process). The 10 Stub failures are the known pre-existing ones. Kinship's "expanded species" test also fails because the untracked wider species library (`.json.gz` shards) reports itself unavailable under the dev server; library loading is outside the host.

## S9 leaderboard (2026-10-14)

- **Data** (`0016_summit_battle.sql`, hand-written like 0015 because the repo keeps no drizzle snapshots): `battle_results` (every finished Summit battle in every mode, with the server-computed score, `score_v`, lead and team, journal and engine version), `leaderboard_battle_daily` (PK `game_id, date, user_id`, rank index `score DESC, turns, completed_at`, staff `hidden` flag), `leaderboard_battle_season` (`game_id, month, user_id`: points, days played, wins) and `battle_daily_stats` (plays, wins, 21 score buckets, lead histogram). Postgres reserves `left`, so the column is `mons_left`; the API field stays `left`.
- **RLS** (`policies.sql`, same change): ENABLE + FORCE on all four. `battle_results` is own session/user SELECT and INSERT `WITH CHECK` the current session, with no UPDATE/DELETE. The two board tables mirror `leaderboard_daily` (self or opted-in, non-hidden; daily entries also need `hidden = false`; writes for self and opted in). `battle_daily_stats` is public read with no write grant: `record_battle_daily_stats(play_id)` (SECURITY DEFINER) counts the calling session's own official battle once (`counted_in_stats`). Every table has a `_service` policy for owner paths. `test:rls` covers the catalog, cross-tenant denial, final results, the stats function and board visibility.
- **Server scoring.** `verifyBattleSubmission` (`@encore/game-summit`): journal shape, journal agrees with the submitted outcome and forfeit, the puzzle decodes against frozen content and for daily/archive plays equals that day's official puzzle (a `daily_index` override or the generated day), the engine and content versions match, `boundsCheck` passes, and the score is recomputed. The battle payload carries `hpPermille` and `redKos` and never a score.
- **API.** `publishBattleResult` runs inside `completePlay` (wins) and `failPlay` / failed completions (losses, draws, give-ups) in the same transaction. A Summit completion without a valid battle is rejected with 400 and rolls back. It stores the result for every mode, counts official dailies into the stats, and ranks only the first official daily of a signed-in, opted-in player (`MIN_ELAPSED_MS` applies and the date must be within a day of server time); the season rollup is updated in the same transaction. Summit no longer writes the time-based `leaderboard_daily`. Boards `battle_daily`, `battle_season` and `battle_alltime` are served by the existing `GET /v1/leaderboard/:game` (scopes global and friends; the viewer's own row is always included); Streaks reuse `streak`. New `GET /v1/summit/:game/stats/:date` (hidden today until the caller has an official result, open once the day closes; percentile from the buckets, rank from the board) and `GET /v1/summit/:game/replay/:playId` (closed days, visible opted-in entries; owner pool with the rules in the query). Admin `POST /v1/admin/leaderboard/battle/:game/:date/:userId/hide` adjusts the season rollup and writes audit `leaderboard.battle.hide` in one transaction. Account export includes `summitBattles`; purge unlinks them.
- **Streaks fix.** A failed daily now also updates `leaderboard_streaks`, so the Streaks board drops a broken streak (it only changed on wins before). This applies to every game.
- **Web.** `/summit/leaderboard` (lazy `summit-leaderboard.tsx`): Today, Season, Streaks and All-time tabs, Everyone and Friends, date and month pickers, a pinned "Your score N: Top N%, rank R" line, a 50-point score chart above Today (after your official battle, or for closed days), expandable `LeaderboardRow`s (now a list item with a button; turns move into the details on phones) with the score breakdown and View replay for closed days, an empty state ("Be the first to beat Red today") and opt-in hints. The result sheet's `rankSlot` shows the percentile and rank after an official daily.
- **Tests.** Unit: `verify.test.ts` (6), API `summit-battles.test.ts` on PGlite with real migrations and policies (8: first-attempt-only, losses below wins, opted-out/guest/practice off the board, tampered results rejected with nothing written, friends scope, stats gating and percentile, replay gating), `summit-stats.test.ts`, web `leaderboard-helpers.test.ts`, contracts, RLS. Playwright `e2e/leaderboard-summit.spec.ts` (API mocked in the browser, a real replay journal built with the battle runtime): Today with chart, breakdown and percentile plus axe, a closed-day replay, the other tabs and Friends, and the empty state.
- **Dependencies.** `@encore/api` now depends on `@encore/game-summit` (simulator-free barrel) and has `@electric-sql/pglite` as a dev dependency; `@encore/db/testing` exports `bootTestDatabase` / `asEncoreApp` for PGlite tests.

## S10 balance, QA and launch prep (2026-10-14)

- **Competent bot.** `heuristic` AI in `@encore/battle-engine` (port of the trainer simulator's rule player; see the engine README) reads a new read-only `AiView` on `AiContext`. Every engine golden is unchanged. `runtime.aiContext('p1', rng)` lets tooling drive the player side.
- **Balance gate.** `npm run summit:balance` writes `docs/summit/balance/` (CSV, PNG and summary); `--check` fails when more than 5% of dates fall outside a 15-85% competent-bot win rate. The CI `summit-balance` job runs it nightly over the next 90 days with 40 battles.
- **Static checks were not enough.** Static fair-day checks alone put 25 of 90 dates (27.8%) outside the band, both too hard and too easy. That triggered the build plan's fallback: a **pre-validated daily index** (ADR 0024 addendum). `npm run summit:daily-index` pinned 2026-11-01 to 2027-10-31 (365 dates, 1.62 candidates simulated per date, every date inside 20-80%). It is a frozen, append-only lookup used only for official dailies.
- **Committed report.** 90 dates × 200 battles: **PASS**, 2 of 90 dates outside the band (both 85.5%). Mean competent-bot win rate 55.4%, greedy 36.6% (`docs/summit/balance/README.md`). Re-pinned in the same change: the launch-day generate goldens, and the scripted e2e win date (now 2026-11-19).
- **Determinism.** `e2e/summit-determinism.spec.ts` runs 20 pinned journals through the real battle worker (a dev-only harness module) in Chromium, Firefox and WebKit. The hashes match Node's in all three. Playwright has `firefox` and `webkit` projects limited to that spec.
- **Performance.** `npm run summit:perf`: on desktop Chromium, engine ready 156 ms, turn median 13 ms and p95 57 ms, and 464 ms for a 56-action replay (about 830 ms for 100). The p95 turn and the 100-turn replay miss the targets. The cause is AI forecast cloning, and the follow-up is recorded in the engine README. CDP throttling did not reach the worker, so a real mid-range Android measurement is still required.
- **Launch assets.** `apps/web/public/summit/og-summit.png` (`scripts/summit-og.mjs`). The Worker serves `/summit` pages with Summit's title, description and card (`run_worker_first` adds `/summit` and `/summit/*`; files under it pass through). A What's new 0.3.0 entry. `docs/summit/launch.md` has the staging smoke list, the production beta steps, the two-week watch list with thresholds, and the public flip.
- **Needs the product owner:** applying migration 0016 to staging and production, the staging smoke and production beta deploys, the real-device perf run, and the public flip after the watch period. P5 stays open until real-phone perf is recorded.

## S11 v1.1 release (2026-10-14)

- **Replay links (#4).** `encodeReplayLink` / `decodeReplayLink` (`src/replay-link.ts`): `R1.<base64url puzzle>.<lead><actions>.<final hash>.<outcome>`, at most 2,000 characters, no server storage. `/summit/replay/<token>` re-simulates the actions and checks the final hash; today's official battle refuses until the day closes. The result sheet has "Copy replay link".
- **Battle report (#5).** `analyzeBattle` (`@encore/battle-engine` `src/analysis.ts`, pure) gives MVP, damage dealt and taken per Pokémon, KOs, crits, misses and a luck meter (observed against expected crits, misses and added effects). The worker builds it with a `report` RPC on a scratch runtime. It opens from the result sheet and from replays.
- **Undo in practice (#8).** The reducer accepts `{type:'undo'}` only for attempts marked `practice` (the host marks practice attempts in the lead phase). It drops the last action plus any forced switch after it; a give-up reopens the battle. The hook re-simulates the shorter journal in a fresh worker. Dailies and archive plays reject it at the reducer and show no button (unit tests and e2e).
- **Sandbox / Free battle (#9).** `/summit/sandbox`: 1 to 6 sets from any published pool against any published trainer, with optional clauses or an inverse battle, then the usual lead pick. It runs on a synthetic `summit-sandbox@1` challenge layered over the frozen content (`sandboxContent`), so the reducer, worker setup and battle UI are unchanged. It is never saved, posted or ranked. Premium gate (ADR 0016): open when billing is off or the player is entitled.
- **Hall of Fame (#20).** On a win the result sheet shows the six taking a bow (static under reduced motion or with animations off), and the team is recorded in `encore:summit-hall-of-fame` (local, capped at 300). `/summit/hall-of-fame` merges that list with won battles in the play-state store, which signed-in sync fills from other devices.
- **Share image (#21).** "Share image" draws a 1200×630 card on a canvas (title, headline, the six, Battle Score). It uses the system share sheet when it accepts files, otherwise it saves a PNG. Today's official battle shows standing/down tiles instead of sprites, so the image is as spoiler-free as the text share. The text share is unchanged.
- **Challenge a friend (#23).** `/summit/challenge?beat=&day=&from=` redirects to that day's daily or archive date and shows the score to beat; the result sheet gives the verdict. No server storage (`lib/summit-challenge.ts`, kept out of the Summit chunk).
- **Today's battle stats (#25).** Migration `0017_summit_v11.sql` adds `lead_wins` and `turns_total` to `battle_daily_stats`; `record_battle_daily_stats` now counts them. The stats contract gains `leadWins` and `avgTurns` (both defaulted, so an older API still parses). After an official battle the result sheet has a "Today's battle stats" panel: win rate, average turns, the most picked leads with their win rates, and the score distribution.
- **Sound and haptics (#27).** Summit's own synth cues (`playBattleSfx` in `lib/game-sfx.ts`) and Vibration API patterns, keyed off the protocol line of the message on screen. Both follow the existing Summit `sound` and `haptics` prefs; haptics also respect reduced motion. Restores and skipped text stay silent.
- **Admin (§11).** `/admin/summit` lists the next 30 UTC days: the team, the static balance score and failed checks, and the competent-bot win rate. `npm run summit:daily-index` now re-simulates pinned dates and writes them to `generated/daily-index-stats.json`, exposed only through `@encore/game-summit/admin` (an API-only subpath). The re-run moved no pinned attempt: 365 dates, 20.0-80.0%, mean 54.8%. Staff can override a **future** date with another fair-day candidate or a pasted puzzle. Overrides are stored in `summit_daily_overrides` (0017, ENABLE + FORCE RLS, SELECT for sessions, writes on the owner pool, `admin_audit` `summit.daily.override` / `summit.daily.clear`). They are served through `GET /v1/puzzles/:game` and used by result verification. Overrides must decode against frozen content, use that date's challenge version and pass every static fair-day check. Today and past dates are refused, so no started battle changes. Moderation lists a day's battle leaderboard with hidden entries and toggles them through the existing audited hide route.
- **Gates.** Unit 997 pass plus the 10 known Node 26 `game-prefs` failures. Summit, leaderboard, admin and determinism e2e: 58 pass (mobile and desktop). Typecheck, lint (0 errors), build, `test:rls` and drift checks pass. Format: the same 9 pre-existing CRLF files. Size: main 2,150 / 2,200 KB, Summit chunks 335 / 350 KB raw (103.5 / 110 KB gzip). S12 needs that headroom watched.
- **Needs the product owner:** applying migrations 0016 and 0017 to staging and production (0017 must be applied before the API that selects `lead_wins` is deployed), and deciding whether a What's new entry ships with v1.1 while Summit is still beta. The prompt asks for one PR per item, but nothing is committed, so the split is the owner's.

## S12 v1.2 release: roster and modes (2026-10-14)

- **Challenges are content.** `summit:content` now writes `src/generated/challenges.json`, and `@encore/game-summit/challenges` (zod-free, main bundle) drives the catalog, the lazy module map, the generate worker, intros, the hub's "Also on today" list and the admin challenge picker. Acceptance: `run-content.test.ts` adds a trainer and challenge from files alone and sees them in the manifest; `challenge-registry.test.ts` checks every manifest challenge has a catalog entry, module, worker generator, intro and stage. Stage art is a small reusable library (`snow-peak`, `cave`, `arena`, `sea`, `meadow`, plus `fog`), so locations pick one in content.
- **Trainer of the week.** Lance (Dragon's Den), Steven (Granite Cave), Wallace (Sootopolis City) and Blue (Indigo Plateau), hand-curated in Gen 3 export format (the simulator export for `summit:import` is not in the repo). A new `rotation` schedule gives each one week in four from 2026-11-02, alongside the Red daily. They use the `heuristic` AI with a new `mistake` param (Lance 0.2, Wallace 0.3, Steven and Blue 0 after the first balance pass found them too easy). Teams are `role-balanced`.
- **Official days.** `isOfficialDay` (scheduled, or before the first scheduled day as the beta preview). Weekly challenges block other days with the next visit, the archive greys them out, the admin calendar lists only their days, and `verifyBattleSubmission` refuses results from them.
- **Team strategies.** `role-balanced`, `themed`, `fixed` and `draft` are implemented (registry tests replace the `todo`s). Draft: the puzzle carries the 12-set offer (the encoding accepts up to 12 ids), a journaled `draft` move keeps 6 in pick order, `battlePuzzle(state)` is what the battle, report, replay, share card, Hall of Fame and score use, the server verifies the draft, sync merges it and replay links carry it. Draft offers skip the two team-composition fair-day checks; the balance bot drafts with `autoDraft`.
- **Weekly twists** (one week in five each): inverse, Little Cup (`gen3-little-cup` pool of 14 level 5 sets against Youngster Joey on Route 30), Water monotype (`themed`), random foe (new Summit-only `randomFoe` modifier: the trainer brings six random pool sets drawn from the puzzle's AI seed) and starting hail. Every new set uses already-covered abilities, items and moves, so the coverage gate needed no new fixtures.
- **Draft daily** (`summit-draft`): twelve offered, keep six, against Red, every day.
- **Coach.** `coachAdvice` (type matchups and speed against the trainer's lead, three ranked picks with reasons; inverse-aware). The `coach` move is journaled, costs 25 points (already in score v1, so `score_v` stays 1), counts as a hint, and coached results carry a "C" mark on the board (`coached` on `battle_results` / `leaderboard_battle_daily`, migration 0018).
- **Badges.** Nine badges (first win, flawless, speedrun, stand firm, comeback, 3/7/30 streaks, beat every trainer). Signed-in players: awarded server-side from verified official results and streaks into `user_badges` (0018, ENABLE + FORCE RLS: own SELECT and INSERT only; purge cascades; included in the data export). `GET /v1/summit/badges` re-derives anything missing from history. Guests keep badges on the device. The hub shows a badge case, and the result sheet names new badges. `voluntarySwitches` (switches not answering a faint) is sent with results for Stand firm.
- **Skins.** `gba-classic` and `gen5-animated` layer on the encore tokens; `summit:assets --styles gen5ani` mirrored 236 animated sprites (about 12 MB of static files, never precached). Animated sprites fall back to still ones under reduced motion. Visual baselines cover all 21 fixtures for all three skins (126 snapshots).
- **Shiny day.** `shinyDaySlot`: about one day in 20 per challenge, one of the player's Pokémon is drawn shiny on the day's team cards and in battle. Visual only.
- **Tooling.** `summit:balance` and `summit:daily-index` take `--challenge`, skip non-official days, and write per-challenge reports. The nightly CI gate runs as a matrix over all eleven challenges.
- **Bundle size.** The roster pushed the Summit chunks to 517 KB raw. Two cuts: the bundle now imports a compact `sprites-runtime.json` (written by `summit:assets`; size and extension only, no hashes), down from 102 KB to 12 KB, and `daily-index.json` stores one base-32 character per day (`{ from, attempts }`), down from 15.7 KB to 2.6 KB and included twice (module and generate worker). That left 437 KB raw / 118.5 KB gzip of real content, so the Summit budget in `scripts/size.mjs` is now **480 KB raw / 130 KB gzip** (was 350 / 110). Per-challenge lazy content is the next step if it grows again. Main bundle: 2,162 / 2,200 KB.
- **Draft daily index** (finished after the v1.2 UI fixes): the balance bot drafts with `autoDraft`. 182 dates pinned, none needing the fallback, and the gate passes with 0 of 90 dates outside the band (competent-bot mean 58.1%, greedy 38.8%). Rebuild `@encore/game-summit` after `summit:daily-index` before running `summit:balance`: the gate reads the built index.
- **Balance.** Each new challenge has its own daily index for 182 days from 2026-11-01 (no date needed the closest-to-50% fallback), and the gate (90 days, 40 battles, official days only) **passes for all nine** with 0 dates outside the band; reports in `docs/summit/balance/<id>/`. Competent-bot means: Lance 50.5%, Steven 54.3%, Wallace 47.4%, Blue 53.5%, inverse 40.3%, Little Cup 64.1%, monotype 58.0%, random foe 55.3%, hail 52.5%.
- **Gates.** Unit: everything passes except the 10 known Node 26 `game-prefs` failures. Full e2e: 293 pass. The remaining failures are pre-existing: the Stub specs (and a11y and visual baselines on the Stub page), Kinship expanded species, and `health.spec.ts`, which still expects a "Play Stitch today" link the committed home page no longer has. WebKit determinism passed on rerun (it timed out under full-suite load), and the free-battle test was fixed: the sandbox now defaults to Red. Typecheck, lint (0 errors), build, size, `test:rls` and drift checks pass. Format: the same pre-existing CRLF files.
- **Needs the product owner:** apply migrations 0017 and 0018 before deploying the API, extend each challenge's daily index past its 182 days as a release task, and the draft index rerun noted above.

## v1.2 feedback round (2026-10-14)

Product-owner feedback after playing the beta, done before S13:

- **Stage alignment.** Platforms and sprites now share one set of anchors (`stages/platforms.tsx`; the stage keeps the 16 / 10 viewBox ratio, so percentages line up). Opponent sprites stand on their platform; the player's back sprite sits on the stage's bottom edge, so its flat crop lines up with the frame instead of sinking into the platform. The per-breakpoint foe offsets are gone.
- **Battle controls.** A 1×/2×/4× speed button (new `turbo` text speed; it also shortens HP and motion animations); the whole message box advances on click or tap; a Team button opens the party in view mode, and every switch-sheet row has an Info toggle with the full set (ability, item, stats, moves); the move log is a side column on wide screens (72rem and up); the result sheet has "Back to home".
- **Share.** The text has a row per side (`You` and the trainer, the trainer in red and black squares) and the image is you against them: two pastel panels, VS, the trainer's sprite, faded knocked-out Pokémon (your six stay tiles on today's official battle).
- **Names.** The Red challenges are now Red's Classic, Red's Draft, Red's Inverse, Red's Water Week, Red's Wildcard and Red's Blizzard. Challenges gained optional `series` (the card chip) and `tint` (pastel card colour) content fields; the catalog uses the challenge name and series label. None of these had shipped, so their v1 files were regenerated rather than versioned.
- **Home.** Category tabs in the order LinkedIn, Wordle, Metazooa, Pokémon (the product owner approved those labels on 2026-10-14; AGENTS.md and the ADR 0003 addendum record the exception: plain labels only). A sliding indicator, arrow keys, a remembered choice and a direction-aware slide (none under reduced motion). Each category has its own card identity: grid paper with a blue spine, letter tiles with a coloured guess row, leafy organic cards, and pastel battle cards with the trainer's sprite, three of their team, the series chip, modifier chips and when it is on next. The Summit hub card carries the same tint.
- **Hall of Fame.** A trophy room: a dark hero with your stats (wins, best score, fastest, flawless), filters by challenge and sort by newest or best, and trophy cards in the challenge's tint inside a gold, silver or bronze frame (900 / 700 points), the six on a pedestal with a crown on the lead, the score on a medal and the beaten trainer in the corner. It now gathers wins from every Summit challenge.
- **Daily completion.** The home "Today" tile read Summit saves at the wrong difficulty and only counted wins; it now reads `medium` saves and shows Won, Played (lost, drawn or voided) or In progress (`lib/daily-status.ts`).
- **Tests.** `health.spec.ts` now covers the tabs (it was failing on the old home page), a battle-controls e2e, and unit tests for the daily status, battle cards and trophy helpers. Summit visual baselines were regenerated for the new stage. Main bundle: 2,181 / 2,200 KB.

## S13 v2 release (2026-10-15)

- **Difficulty tiers (#16, D6).** Easy, medium and hard on every challenge. A date's tiers share the medium daily's six and seeds (`generateAtTier`), so the pre-validated pin covers all three; puzzles carry `tier` only off medium (`|e` / `|h`), so no existing encoding changed. Easy is greedy with a 40% slip (new `mistake` param on `greedy`); hard is the competent heuristic with a new `sharp` param (sure knockouts first) plus the trainer's team 5 levels up, because the mind alone made no difference to trainers that already play without mistakes (Steven: 59% medium vs 61% hard before the boost, 41% after; Red 60% to 30%; easy 74-98%). Migration `0019_summit_v2.sql` keys battle results, boards, seasons and day stats by `difficulty`; the API filters every battle query by it. The Summit page has a tier picker (remembered in prefs), the leaderboard a tier toggle, and the home tile reads the remembered tier.
- **New generations (#17).** `summit-kanto` (Gen 1, Giovanni at Viridian Gym, Thursdays) and `summit-sinnoh` (Gen 4, Cynthia at the Sinnoh League, Tuesdays). Gen 1 sets have no ability, item or nature (DVs and stat experience default to max; stats match the simulator for every frozen set and for +5 levels). Coverage is now per generation (`gen1/...`, `gen4/...`): 32 Gen 1 and 55 Gen 4 fixtures, 164 in all, each translated with no unknown protocol kinds. The Gen 1 type chart (Ghost does nothing to Psychic) is tested against the simulator. The translator says Special in Gen 1; Gen 1's Recharge turn is handled. Cynthia leads with Garchomp: Spiritomb has no weakness in Gen 4, so no team could ever pass the lead-answer check. Daily index: Kanto 54 dates (mean 60.8%), Sinnoh 52 dates (mean 53.7%), no fallbacks.
- **Gauntlet (#15).** `summit-gauntlet`, the Indigo League on weekends: Lorelei, Bruno, Agatha, Lance, then Champion Blue, one six. HP and PP carry (the engine takes `p1.carry`; snapshots report party PP with `reportPp`); between battles survivors get 50% back and fainted Pokémon return at 75%, statuses clear. Balance probes: with no revive no bot ever won (0% at every restore level); full restore and revive gave 44%. Won battles move to `cleared` and the play returns to the lead phase, which is also how it resumes between battles (`GauntletBreak`). Journals carry `cleared`; sync merging treats an unfinished battle as a prefix of the same battle won. Score version 2: pace par is 6 turns per battle and a loss scores up to 450 for the share of all trainer Pokémon knocked out. Replay links are not offered for gauntlets (a link holds one battle).
- **Dex (#24).** `/:game/dex`: every species you can field, with battles, win rate, MVPs (most KOs, then damage, from worker snapshots), KOs and leads, from local and synced play states. No server table.
- **Custom set builder (#10).** In the sandbox, Gen 3 only: any species with mirrored art (77), its Gen 3 abilities, moves it or an earlier form learns from a Gen 3 source, any Gen 3 item (106), nature and EVs. `summit:legality` writes the data (39 KB raw / 11 KB gzip); it loads as the `summit-legality` chunk with its own budget (150 KB raw / 45 KB gzip). Hand-built copies of pool sets compile identically to the compiler.
- **Server verification (D10, #12).** `resimulateJournal` / `verifyStoredBattle` (engine injected) replay every battle of a journal and compare hashes and stored fields. The API checks a capped batch of closed-day ranked entries in the hourly cron when `SUMMIT_SERVER_VERIFY=true` and the verify engine (`npm run summit:verify:engine`, 2,006 KB raw / 432 KB gzip, git-ignored) is deployed via `find_additional_modules`; staff can run a day from `/admin/summit` and review mismatches there. `npm run summit:verify` does the same from Node on any plan. Verdicts land in `battle_results.verify_*` (0019); nothing is hidden automatically.
- **Balance gates** (90 days, 40 battles, competent bot): Kanto PASS (17 dates, mean 61.6%), Sinnoh PASS (15 dates, 51.3%), gauntlet PASS (30 weekend dates, 40.4%); its daily index has 58 dates, no fallbacks, mean 36.6%. Tier reports for Red: easy PASS (76.4%), hard PASS (34.9%, 1 of 90 dates outside its 2-95% band). Tier bands are informational (CI gates medium) and wider because tiers reuse the medium pins: hard must not be hopeless (at least one win in fifty).
- **Bundle size.** v2 content pushed the Summit chunks to 636 KB raw / 153 KB gzip: frozen content is about 183 KB minified and ships twice (module and generate worker). The Summit budget is now 680 KB / 170 KB; per-challenge lazy content is the follow-up before more content lands. The set builder chunk is 46 KB raw / 14 KB gzip under its own 150 / 45 KB budget. Main bundle 2,190 / 2,200 KB. The default API Worker bundle carries no simulator code (checked with a Wrangler dry run).
- **Fixed on the way:** the tier picker first sat beside the battle panel in the Summit shell's flex row, squeezing the panel to a 54 px column on phones; the Summit main is now a column. Tier changes in practice start a fresh practice battle, and off-medium practice-today and archive saves carry the tier in their keys, so a switch never restores the other tier's save.
- **Gates.** Unit: game-summit 548, battle-engine 225 + 164 mechanics, API 100, web all except the 10 known Node 26 `game-prefs` failures; `test:rls` 16. E2E (desktop and mobile): Summit 50, v2 10, leaderboard 8, health and admin, visual 126 Summit baselines unchanged; determinism passes in all four browsers (WebKit timed out once under balance-run load, then passed). Typecheck, lint (0 errors), format, size, rules, ignore and version checks pass.
- **Needs the product owner:** apply migration 0019 (after 0016-0018) before deploying the API; decide on paid Workers and, if so, add the `find_additional_modules` rules to `wrangler.toml` and set `SUMMIT_SERVER_VERIFY`; extend the daily indexes past 182 days; real-device performance.

## S13 follow-up: per-challenge lazy content (2026-10-15)

Forum item 10: the browser now prepares a challenge with
`@encore/game-summit/lazy` before exposing its synchronous GameModule. Pool,
trainer, location and description snapshots load only for that challenge,
including every historical version's dependencies and every gauntlet stage.
Challenge metadata remains available for schedules and badges. The generate
worker omits description text. Node and API retain synchronous full content
via an explicit `workerd` condition (Wrangler also enables `browser`).

`summit:content` generates the loader map from frozen files. The Vite build
emits 26 compact hashed JSON assets shared by the page and generate worker;
frozen source files, content hashes, generator versions and daily encodings
are unchanged. Duplicate requests share promises within each context, failed
requests can retry, and existing registry readers see appended snapshots.
Direct replay and leaderboard pages wait for their challenge; sandbox, Dex
and Hall of Fame prepare the full catalog. Dev fixtures and the determinism
harness prepare content too. Home daily tiles read Summit saves without
preloading every challenge's teams.

Measured production output (public shell files included): main **2,177 /
2,200 KB**; Summit **507,539 / 680,000 bytes raw, 149,242 / 170,000 bytes gzip**;
engine **2,057,595 / 2,600,000 bytes raw, 438,877 / 600,000 bytes gzip**; set
builder **45,573 / 150,000 bytes raw, 14,015 / 45,000 bytes gzip**. Every data
asset is counted in the existing aggregate Summit budget. Shared snapshots
total 175,994 raw bytes; Red's four assets are 54,940 raw / 10,551 gzip bytes
(code and sprites excluded). Size can inspect isolated builds through
`WEB_DIST_DIR`, without replacing the existing web output.

Vitest covers lazy/eager generation, decode, initial state and battle setup
for all 14 challenges, three dates and three tiers; earlier content versions;
all gauntlet trainers; fetch isolation, deduplication, HTTP/JSON failures and
retries; complete catalogs; route loading/error/stale-completion states; and
module-cache recovery. A build test uses the actual web Vite configuration
for page and worker graphs, verifies shared compact assets and separately
checks Wrangler's eager, simulator-free graph. A patch changeset is included.

Validation: root `npx tsc -b` passes; game-summit **571** Vitest tests and
related web suites **120** pass. Seven targeted desktop browser checks pass
(Kanto battle, gauntlet hub, Dex, custom set builder, complete free battle,
shared replay links and all 20 determinism journals). The free-battle rerun
was isolated after an editing-triggered Vite restart reset its first attempt.
Content check reports 0 writes and 37 unchanged frozen artifacts. Changed-file
formatting, rules/ignore/version checks and lint pass (0 errors, the existing
home `iso` hook dependency warning). No commits, shared migrations or deployment.

## S13 release operations (2026-10-15)

The product owner authorized commit, migrations on all environments and
deployment. Release commit: `b8e4398` (`summit/v12-feedback`). Local migrated
0015-0019, staging's existing 0019 was confirmed and its RLS reapplied, and
production migrated 0019 before activating the uploaded release. All three
databases are current through 0019 with forced RLS on every public table.

Live Worker versions (100% traffic, tag `summit-b8e4398`):

- Staging: `2c1085a8-ca5b-45b6-8651-f3e564d9c7a4`,
  <https://staging.encore.casa>.
- Production: `4d66c34e-b935-4b5c-9fd6-da0ee0936d3c`,
  <https://encore.casa>.

The full unit suite passes under Node 22.23.3: 158 files, 1,321 passed and four
skipped. API tests (100), RLS tests (16), typecheck, lint, changed-file format,
drift checks and both Worker packaging dry runs pass. The real workspace
Vite 6.4.3 release build is 2,192/2,200 KB main; Summit is 511,580 raw /
150,641 gzip bytes under the unchanged 680,000 / 170,000 budget. Live smoke
checks on both environments verify health, current release HTML, byte-matched
scripts/pools, all tier boards and actual Gen 1/3/4 browser battle starts.
Existing variables and secrets were preserved. Optional server verification
remains off; paid verification, longer daily indexes and real-device checks
remain owner work.
