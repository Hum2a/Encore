# @encore/battle-engine

Deterministic, reusable singles-battle adapter. It contains no published Pokémon pool, trainer roster or Summit product rules. Test-only teams live in `src/__fixtures__`.

`ENGINE_VERSION` is **`@pkmn/sim@0.10.11`**, pinned exactly in package.json. `@pkmn/img@0.3.4` is a development dependency for future asset tooling. The calculator spike uses exact `@smogon/calc@0.12.0` as a development dependency; it is not shipped in the worker.

## Import boundary and API

The main export is safe for a game module or web registry: types, seeds, formats, protocol helpers and the client. It does not import the simulator. Browser simulation happens only in the lazy worker. `@encore/battle-engine/runtime` is for that worker and Node tests/tooling; never import it into a game module, web shell or generate worker.

```ts
import {
  ENGINE_VERSION,
  createBattleClient,
  buildFormat,
  runtimeOptions,
  showdownSeedFrom,
  aiSeedFrom,
} from '@encore/battle-engine';
import { makeRng } from '@encore/engine-core';

const rng = makeRng(seed);
const modifiers = [{ kind: 'startingWeather', weather: 'raindance' }] as const;
const client = createBattleClient(); // only when entering battle play
const initial = await client.init({
  engineVersion: ENGINE_VERSION,
  format: buildFormat('gen3', modifiers),
  options: runtimeOptions(modifiers),
  seed: showdownSeedFrom(rng.fork('battle')),
  p1: { name: 'Player', team: playerSets, lead: 0 },
  p2: {
    name: 'Opponent',
    team: opponentSets,
    lead: 0,
    ai: { profile: 'greedy', seed: aiSeedFrom(rng.fork('ai')) },
  },
});
const turn = await client.choose({ type: 'move', idx: 0 });
await client.replay(savedActions, savedHashes);
await client.dispose();
```

Sets are authored data supplied by the caller, with species, 1-4 moves and optional name/item/ability/nature/level/gender/EVs/IVs. There are 1-6 Pokémon per side. Content legality belongs to a full-engine offline validator; runtime custom games do not impose an OU tier. Leads and switch indexes refer to original team slots, even after Showdown swaps its internal party order. Move indexes refer to the current request, including the synthetic Struggle request when PP is exhausted.

`buildFormat` supports `gen1` through `gen9` singles and rejects unknown rulesets/modifiers. `levelOverride`, `itemClause`, `sleepClause`, `speciesClause` and `inverse` map to Showdown rules. `startingWeather` maps to `runtimeOptions`, providing persistent initial weather. Gen-specific mechanics and move categories come from the pinned simulator.

For this exact simulator pin, Item Clause must be `Item Clause = 1`. The extraction has no built-in Inverse Mod rule, so the runtime installs a deterministic adapter rule in the simulator registry: reverse type weaknesses/resistances and treat type immunities as weaknesses, while retaining ability immunities. The rule is available to forecast copies and journal replay as well as live play. Runtime tests exercise the rule strings, inverse type immunity and replay; the main barrel still imports no simulator.

`BattleRuntime(setup)` exposes `initial()`, `choose(action)`, `replay(actions, expectedHashes?)`, `state()` and `destroy()`. `initial()` gives the current snapshot plus the full protocol accumulated so far with a null record; `choose()` gives the action's protocol and `TurnRecord`. Replay rebuilds from the original setup, validates every provided hash, and adopts the new state only when the whole journal passes. A rejected journal leaves the previous runtime intact. A caller restoring persisted play **must supply all expected hashes**, then void mismatches according to its game policy. The optional hash-free form supports developer playback, not saved-play validation.

Resolutions contain `{state, protocol, record}`. A turn record contains `{action, logHash, snapshot, outcome}`. Snapshots are JSON-serialisable: both parties (`p`/`r`), active original slots (`pa`/`ra`), turn, outcome, forced-switch flag, legal switches and move metadata. `won`/`lost` are from p1's perspective; `tie` is preserved as an engine outcome for the consuming game to interpret. The default turn cap is 500, with an optional lower cap for consumers/tests. The cap ends after that completed turn, without exposing a fictitious next turn.

The worker drives opponent decisions until p1 has a new request, including forced switches and double-faint transitions. Invalid/disabled choices are rejected. Native `forfeit` is supported as an action; a forced switch must be selected first. `destroy()`/client disposal release the runtime and worker.

## Worker protocol

Requests: `{id, v: 1, type: 'init'|'choose'|'replay'|'dispose', ...}`. Init carries `setup`; choose carries `action`; replay carries `actions` and optional `expectedHashes`. Replies retain id/version and carry either `{ok: true, result}` or `{ok: false, error: {code, message}}`.

Error codes are `illegal_choice`, `replay_rejected`, `engine_crash`, `engine_unavailable`, `timeout`, and `version_mismatch`. `engine_unavailable` means the worker script never loaded (a bare `error` event before any reply, typically a stale hashed chunk after a deploy); the web client reloads once for fresh assets, the same recovery as game boards. The client has a 30-second watchdog. Timeout/crash terminates the worker, rejects all pending calls and clears listeners. Recovery creates a fresh client and replays the last saved journal; it never rerolls the setup. Initialization rejects an unavailable engine version. RPC-version mismatches are also explicit.

Protocol parsing selects private/public lines from Showdown `|split|` blocks. Canonical records use the omniscient channel. `logHash` is engine-core `cyrb53` over newline-joined canonical lines, with all `|t:|` timestamps removed. Typed events cover move/switch/drag/damage/heal/faint/turn/win/tie; other protocol kinds retain command/arguments for a game-specific phrasebook.

## AI and damage-source spike

The registry ships `random` and `greedy` and supports additional profiles. AI uses its own engine-core `makeRng` stream, never the battle PRNG. Greedy chooses KO-capable moves first, preferring accuracy; otherwise it maximises mid-roll damage times accuracy. With no super-effective damaging move, a 12% AI-RNG roll may choose a status move. A forced replacement maximises its best move's expected damage, and greedy never voluntarily switches. Stable slot ordering breaks remaining ties.

**`heuristic`** (`src/ai/heuristic.ts`) ports the trainer simulator's rule player (`Simulation-test-1.ts`, MIT). In order, it:

1. switches out of a bad matchup (a type, speed and HP-fraction score; a switch-out threshold);
2. uses Fake Out on its first turn, and Explosion when low;
3. sets screens, hazards and hazard removal;
4. recovers when low, and sets weather;
5. sets up at full HP in a good matchup;
6. applies per-status rules (burn physical attackers, paralyse faster foes, and so on), accuracy drops and Protect;
7. otherwise uses its best forecast hit.

Changes from the original: it uses the engine's damage forecast instead of base power times a stat ratio, scores HP as a fraction, drops Dynamax and Tera, and takes randomness only from the AI RNG. It reads the optional **`AiView`** on `AiContext`. The runtime fills the view from simulator state with pure reads (no RNG, no log), so greedy and random behave as before and every golden is unchanged. `runtime.aiContext('p1' | 'p2', rng)` exposes the same context to Node tooling; `summit:balance` uses it to drive the player side.

`registerAi`/`getAi` and their context types are exported through the simulator-free barrel. Register additional profiles inside a custom worker entry or Node tooling before initializing the runtime; browser registrations do not transfer functions into a separate worker.

Both damage sources implement `DamageSource`. The shipped adapter uses the simulator's generation-specific formula on **detached state copies**, with noncritical endpoint rolls and pre-damage absorption/immunity hooks. It includes current boosts, status, weather, abilities, items and field effects. Showdown's serializer retains references to sets/logs, so the adapter clones the captured state and each forecast copy before invoking callbacks. Damage previews cannot append to the live log, heal a live battler or advance live RNG. Accuracy previews apply move/accuracy/boost hooks. A forecast is an ordinary-hit estimate at the current state, not a prediction of the opponent's eventual action, future switch or random secondary effects; mechanics coverage should expand with future content.

**Move forecasts in play.** With `setup.forecast: true`, every `Resolution` from `init`/`choose`/`replay` carries `forecast: MoveForecast[]` for the player's current moves against the active foe: `{ idx, min, max, percentMin, percentMax, accuracy, effectiveness }` (an empty array while a switch is required). The UI shows it as the expected damage range, gated by the `damageRanges` pref. Forecasts run on detached copies (the replay copy is built with `forecast: false`), so turning them on or off never changes the log hash.

`build/calc-damage.ts` is the independent generation-aware calculator prototype, mapping current Pokémon and weather/screen state into `@smogon/calc`. The native adapter was selected because it matched the Gen 3 comparison fixtures and avoids the calculator's extra bundled data. Tests compare ordinary moves, Gen 3 type split, Choice Band/Light Ball/type items, Guts/burn, boosts, rain/sun, fixed damage, Explosion and absorption/immunity. Tests also assert complete live-state and RNG isolation. This coverage is not a claim of calculator parity for every move in all nine generations.

## Heuristic AI params

Trainer content can tune the `heuristic` profile with `ai.params`:

- `mistake` (0-1, default 0): the chance of a random legal move instead of the rules. No RNG is drawn when it is 0, so defaults keep every golden.
- `switchThreshold` (default -2): the matchup score below which it switches out. Lower values make a stubborn trainer.

## Performance (section 13)

`npm run summit:perf -- --throttle 4 --runs 5` serves the production build and drives the hashed `battle-engine-*` worker over its real RPC in Chromium (median of 5 runs). It is run from a static same-origin document, so no app code interferes. Results on 2026-10-14, desktop Windows:

| Measure                                         | Result                               | Target (mid-range Android) |
| ----------------------------------------------- | ------------------------------------ | -------------------------- |
| Engine ready (worker start + init, no prefetch) | 156 ms                               | <= 1.5 s                   |
| Turn resolution, median (with forecasts)        | 13 ms                                | <= 50 ms                   |
| Turn resolution, p95                            | 57 ms                                | <= 50 ms                   |
| Replay                                          | 464 ms for 56 actions (~8.3 ms each) | 100 turns <= 500 ms        |

- **Not yet met:** the p95 turn and a 100-turn replay (about 830 ms extrapolated). The cost is the AI's damage forecasts. Each move Red scores (and each bench Pokémon on a forced switch) clones the battle state twice, and the replay pays the same per step. The follow-up is to cache Red's forecasts per turn and share one clone across the min and max rolls, keeping forecasts detached.
- **Throttle caveat:** CDP CPU throttling did not visibly slow the dedicated worker (results at 1x and 4x were within noise). So these are desktop numbers. The release gate still needs a real mid-range Android measurement (launch runbook, section 1).

## Stripping and budgets

`build/vite-plugin.ts` exports `summitEngineStub()` for Vite/Rollup and `summitEngineEsbuildStub()` for scripts/tests. Only `@pkmn/sim/build/esm/data` learnsets, legality and text modules are replaced. A Learnsets **Proxy** returns `{learnset: {}}` for missing keys; a plain empty object is not load-safe. Full data remains available to Node content validation. Runtime move/species/ability/item/rules/mechanics data is retained.

**Keep constructor names when minifying.** Showdown `State.toRef` encodes `constructor.name`, and deserialization expects names such as `Pokemon` and `Side`. Both esbuild tooling and the web Vite configuration use `keepNames: true`. Differential tests run the minified browser bundles, and a separate test builds the real lazy worker through the web Vite config.

Only the battle worker gets a `battle-engine-[hash].js` name and the stub plugin. Other workers retain their original naming and main-budget accounting. `scripts/size.mjs` prints a separate 2,200 KB main total and engine limits of **2,600,000 bytes raw / 600,000 bytes gzip**. Worker files are summed, preventing multiple engine entry chunks from evading the limit. Static Summit sprites/catalogues are outside those executable-asset totals. This phase creates no Summit renderer, so the app itself does not yet request the engine chunk; the integration test exercises that path.

Run `npm run summit:engine:bench` for reproducible full/native/calculator bundle measurements and Node init/per-turn timings. It builds the core/package first and runs 20 scripted 3v3 battles, accumulating all move/forced-switch work within each engine turn. Measurements here describe this development machine, not a mobile performance certification. Final measured figures and repository gate results are recorded in the [build plan](../../docs/summit-build-plan.md#s1-engine-verification-2026-10-13).

Measured 2026-10-13 with esbuild 0.25.12, minified browser ESM, `keepNames` and gzip level 9:

- Full native worker: 6,543,209 bytes raw / 1,015,251 bytes gzip.
- Selected stripped native worker: **2,045,532 bytes raw / 434,949 bytes gzip**.
- Stripped calculator prototype: 2,564,011 bytes raw / 555,310 bytes gzip.
- Node 22.12.0: init mean 1.58 ms / p95 16.34 ms; engine work per turn mean 8.24 ms / p95 16.82 ms, over 226 turns and 260 actions.

## Mechanics fixtures

`src/__fixtures__/mechanics/definitions.ts` holds 77 tiny scripted Gen 3 battles (test-only content), one or more per Summit mechanics-coverage key: abilities (Intimidate, Levitate, Volt/Water Absorb, Flash Fire, Sand Stream, Swift Swim, Chlorophyll, Static, Effect Spore, Synchronize, Natural Cure, Marvel Scale, Guts, Pure Power, Rock Head, Inner Focus, Keen Eye, Immunity, Sturdy, Trace, Clear Body, the pinch abilities), items (Leftovers, Choice Band lock, Light Ball, the 1.1x type items, Chesto with Rest, Sitrus 30 HP) and moves (Spikes, Rapid Spin, Roar, Pursuit, Focus Punch, Fake Out, Protect, Substitute, Haze, screens and Brick Break, Explosion draw, Struggle, status rules, priority, secondary effects and more).

Random effects are handled by search: `npm run summit:mechanics -- --update [--only=id,id]` tries deterministic seed candidates until the expected lines appear in order (plus optional forbidden lines, a same-seed variant such as "without the ability", and custom checks like damage ratios or heal amounts), then pins the seed, matched lines, full log and hashes in `goldens.json`. `npm run summit:mechanics` (and the unit suite) replays every pinned seed and fails on any difference, so an engine change that alters a mechanic shows up as a reviewable diff. The Summit text for these logs is tested in `@encore/game-summit`.

## Versioning and verification

Upgrade only with a deliberate exact-pin/`ENGINE_VERSION` change, reviewed fixtures and differential tests. The consuming Summit game cuts over at **00:00 UTC**, bumps generator version, voids old-engine in-progress official battles with a notice and keeps completed records. Old result retention does not guarantee old-engine replay support. Content freezing and date policies stay with the consuming game; this package does not use a clock or mutate content versions.

`npm run test:unit -w @encore/battle-engine` covers seed/format/protocol validation, AI rules, live/replay determinism, immutable replay rejection, forced switches/double faint, all singles generations, PP/Struggle, turn cap, worker lifecycle/watchdog, 20 pinned complete journals, 200 full-versus-stripped seeded legal battles, import boundaries, worker sizes and actual Vite wiring.

Golden journals are committed in `src/__fixtures__/goldens.json`. `npm run summit:engine:fixtures` refuses to overwrite them; after a reviewed engine change build the package and use `node scripts/summit-engine-fixtures.mjs --update` from the repo root, inspect the new hashes and rerun the suite. Test fixtures are mechanical examples, not game content.

Upstream references: [simulator extraction](https://github.com/pkmn/ps), [Showdown protocol](https://github.com/smogon/pokemon-showdown/blob/master/sim/SIM-PROTOCOL.md), [calculator](https://github.com/smogon/damage-calc). Simulator, calculator and image tooling use MIT licensing; retain upstream notices when distributing them.

## v2 (S13)

- **Carry-over for gauntlets:** `BattleSetup.p1.carry` (per original team slot: `{ hp, pp[] }`, `null` = fresh; HP 0 means fainted, the lead must be standing) is applied before the trainer joins, and `reportPp: true` adds each player Pokémon's `pp` to snapshots so the next battle can carry it.
- **AI params for difficulty tiers:** `greedy` takes `mistake` (a random move instead, no RNG drawn at 0); `heuristic` takes `sharp` (a sure knockout before any utility rule). `AiMoveInfo` now carries `priority`.
- **Rulesets:** Gen 1 sets default to No Ability; Gen 1's Recharge pseudo-move forecasts as non-damaging. Mechanics fixtures take a `ruleset` (`definitions-gen1.ts`, `definitions-gen4.ts`).
