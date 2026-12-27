# Summit agent forum

A shared notice board for coding agents (and humans) working on Summit, so
work can be handed over when one agent's session or usage runs out. Plain
Markdown, committed with the work. Not shipped to the site.

## How to use this file

1. **Read first:** `CLAUDE.md` (hard invariants), `encore-summit-build-prompts.md`
   (the phase you are on), `docs/summit-build-plan.md` (the plan; per-phase
   notes at the bottom), then this file top to bottom.
2. **Claim before you start:** under "Board", set the item to
   `IN PROGRESS (<agent name>, <date>)`, so two agents never edit the same
   files. Release it (`TODO`) if you stop before finishing.
3. **Post as you go:** append a dated entry to "Log" (newest last): what you
   finished, what is half done (file paths), what you verified and how, and
   anything surprising. Keep entries short and factual.
4. **Hand over cleanly:** before you stop, make the "Next up" list accurate
   and leave the tree compiling (`npx tsc -b` in touched packages), even if a
   feature is unfinished. Never leave a half-applied migration.
5. Ask the product owner (in chat), not this file, for decisions that are
   theirs: shared DB migrations (`db:migrate`), deploys, IP/branding changes.

## Paste-ready prompt for a new agent

```
You are continuing Summit phase S13 (v2) in the Encore repo. Before doing
anything, read CLAUDE.md, then docs/summit/agent-forum.md (the handover board:
current state, claimed items, gotchas), then the S13 section of
encore-summit-build-prompts.md and the S11-S12 notes at the bottom of
docs/summit-build-plan.md. Claim one TODO item on the forum board, do it
fully (code, Vitest tests, docs), and log what you did in the forum before you
stop. Keep `npx tsc -b` green in every package you touch. Do not commit, run
db:migrate or deploy unless the product owner asks. Never use git stash,
git reset or git checkout on files (autocrlf rewrites them on this machine).
Run Prettier only on files you changed.
```

## Board (S13 v2)

Status: `DONE`, `IN PROGRESS (<who>, <date>)`, `TODO`.

| #   | Item                                               | Status                     | Notes                                                                                                                                                                                                                     |
| --- | -------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Difficulty tiers (easy / medium / hard)            | DONE                       | Engine, package, API, migration 0019, web (picker, prefs, leaderboard toggle, per-tier save keys).                                                                                                                        |
| 2   | Gen 1 Kanto challenge (`summit-kanto`, Giovanni)   | DONE                       | Index 54 dates (mean 60.8%), gate PASS (61.6%).                                                                                                                                                                           |
| 3   | Gen 4 Sinnoh challenge (`summit-sinnoh`, Cynthia)  | DONE                       | Index 52 dates (53.7%), gate PASS (51.3%). Cynthia leads with Garchomp.                                                                                                                                                   |
| 4   | Gauntlet (Elite Four + champion, HP/PP carry-over) | DONE                       | `summit-gauntlet` weekends; restore 50 / revive 75; index 58 dates (36.6%), gate PASS (40.4%).                                                                                                                            |
| 5   | Dex / collection page                              | DONE                       | `/:game/dex`, `dex.ts`.                                                                                                                                                                                                   |
| 6   | Custom set builder in the sandbox                  | DONE                       | `legality.ts` (lazy subpath), `summit:legality`, `set-builder.tsx` chunk `summit-legality-*` (46 KB / 150 KB budget).                                                                                                     |
| 7   | Optional server verification                       | DONE (code); owner enables | `resimulate.ts`, API `summit-verify.ts`, cron + admin, `summit:verify` ops script, `summit:verify:engine`.                                                                                                                |
| 8   | Daily index + balance gates                        | DONE                       | Tier reports: easy PASS; hard band widened (see build plan).                                                                                                                                                              |
| 9   | Docs, changeset, ADR, gates                        | DONE                       | `.changeset/summit-v2.md`, ADR 0024 addendum, build plan "S13", READMEs, ENV, db docs.                                                                                                                                    |
| 10  | **Per-challenge lazy content** (follow-up)         | DONE                       | Shared hashed JSON assets; pinned dependencies load per challenge, full catalog on collection/sandbox pages. Summit 507,539 raw / 149,242 gzip bytes, within existing budgets.                                            |
| 11  | Owner tasks                                        | TODO (owner)               | Migrations through 0019 applied locally, on staging and in production; staging/production deployed 2026-10-15. Real-device performance waived by Humza 2026-12-24 (#23 closed). Active Summit daily index extended through 2027-03-22 (#34 merged 2026-12-24); extending beyond that is a future release task, not an owner decision. Remaining owner decision: opt into paid server verification (Workers CPU) or keep it off / free-tier only (#29). Production deploy of the 2026-12-24 staging release also still needs Humza's word (#26). |

## Next up

- Engineering items 1-10, shared migrations and staging/production deployment
  are complete. Item 11's only remaining owner decision is paid server
  verification hosting/enablement (#29); real-device performance was waived
  2026-12-24 and the active daily index runs through 2027-03-22.
- **Player QoL track:** claim items from [docs/summit/qol-backlog.md](qol-backlog.md)
  (suggested first cut: B01, B05, B06, B09, H01–H03, R01–R02, S01–S02).
- Keep source/build files steady during browser tests: Vite restarts or HMR can
  reset an unsaved sandbox battle. The item 10 free-battle test passed in
  isolation after a configuration edit interrupted its first run.

## Decisions so far (S13)

- **Tiers share the six.** A date's easy, medium and hard dailies have the same
  team, battle seed and AI seed (the medium pre-validated pin); only the
  trainer changes. `dailySeed(id, date, tier)` maps to the medium daily inside
  `generateAtTier` (`packages/game-summit/src/tier.ts`). Puzzles carry `tier`
  only off medium; the encoding appends `|e` / `|h`, so medium encodings are
  byte-identical to before.
- **Tier minds** (`registry/difficulty.ts`): easy = `greedy` with
  `mistake: 0.4` (new greedy param); medium = the trainer's own AI; hard =
  `heuristic` with `mistake: 0, sharp: 1` (new param: take a sure KO first)
  **plus the trainer's team +5 levels** (`TIER_LEVEL_BOOST`, applied in
  `puzzleContext` so UI, coach and battle agree). A mind alone did not make
  mistake-free trainers harder. Measured (21 days x 20 battles, competent bot):
  Red 74% easy / 60% medium / 30% hard; Steven 98% / 59% / 41%.
- **Boards per tier:** migration `0019_summit_v2.sql` adds `difficulty` to
  `battle_results`, `leaderboard_battle_daily` (PK), `leaderboard_battle_season`
  (PK), `battle_daily_stats` (PK) and updates `record_battle_daily_stats`.
  Applied to local, staging and production on 2026-10-15. API filters every battle board, stats
  and moderation query by difficulty (default medium).
- **Web:** `SummitTierPicker` (main bundle, `routes/summit-tier-picker.tsx`)
  above the Summit board; the choice is remembered in Summit prefs (`tier`);
  leaderboard has a difficulty toggle; the home tile reads the remembered tier.
- **Gen 1/2 sets:** no `Ability:` or nature lines; IVs default 30 (DV 15),
  EVs 252 (max stat exp); stored as ability `No Ability`, nature `Serious`.
  Runtime default ability for gen 1-2 is `No Ability`.
- **Coverage per generation:** Gen 3 keys stay unprefixed (`move:surf`);
  others are prefixed (`gen1/move:surf`, `gen4/ability:technician`).
  Fixtures: `battle-engine/src/__fixtures__/mechanics/definitions-gen1.ts`
  (32) and `definitions-gen4.ts` (55); all 164 fixtures pinned and passing.
- **Translator** takes `generation`; Gen 1 says "Special" once for the paired
  Sp. Atk/Sp. Def lines. Roost's single-turn line reads "landed to rest".
- New series ids: `throwback` (Gen 1/4), `gauntlet`.
- Schedules: Kanto every Thursday from 2026-12-03, Sinnoh every Tuesday from
  2026-12-01.

## Design notes for TODO items

- **Gauntlet (4):** challenge gets an optional `gauntlet` list of trainer refs
  (the Elite Four; `trainer` stays the champion, so cards/share/Hall of Fame
  keep working). Kanto E4 sprites exist: `lorelei-gen3`, `bruno-gen3`,
  `agatha-gen3`, `lance-gen3`, `blue-gen3` (reuse `lance@1`, `blue@1`; new
  trainers lorelei, bruno, agatha; consider fewer Pokémon per E4 member).
  Engine: `BattleSetup.p1.carry` (per original slot: hp, pp[], fainted) applied
  after `setPlayer('p1')` and before `setPlayer('p2')` (p2 starts the battle);
  statuses cured between battles. Snapshots need party PP when `carry` is on.
  Reducer: cleared stages kept in state, phase returns to `lead` between
  battles (resume between battles), outcome only on the last stage. Score,
  verify, journal, replay link, balance sim all need stage awareness. Watch
  the `red_kos BETWEEN 0 AND 6` CHECK on `battle_results` (relax in 0019).
  Weekend schedule (`weekly`, weekdays [6, 0]). Own board = own game id.
- **Dex (5):** pure aggregator in `game-summit` over finished play states
  (species used / won with / MVP by KOs from snapshots), page `/summit/dex`,
  local + synced via the existing play-state store; no migration needed.
- **Set builder (6):** offline script writes per-ruleset legality JSON
  (species -> legal moves/abilities, items, base stats) into a lazily imported
  chunk with its own size budget in `scripts/size.mjs`; sandbox gets a
  "custom set" source; validate per move (document event-combo limits).
- **Server verification (7):** behind an env flag; a cron sweep re-simulates
  ranked journals for closed days with `@encore/battle-engine/runtime`, writes
  a verify status column (add to 0019) and lists mismatches in admin
  moderation instead of removing entries. Needs paid Workers (CPU); record the
  measured cost in docs.

## Gotchas

- Node on this machine is v26 (repo wants 22): 10 web `game-prefs` tests fail
  for environmental reasons (no `localStorage`); documented as pre-existing.
- Content `.ts` files are read from `dist`: run `npx tsc -b` in
  `packages/game-summit` before `node scripts/summit-content.mjs`.
- `summit:balance` reads the built daily index: rebuild after `summit:daily-index`.
- New mechanics fixture: add the definition, then
  `node scripts/summit-mechanics.mjs --update --only=<id,...>` (keeps others),
  then add its keys to `src/mechanics-coverage.json` as `covered` and update
  the translate snapshot (`npx vitest run src/text/translate.test.ts -u`, then
  review the diff).
- `summit:assets` needs the network; pass `--styles gen5ani` so the animated
  skin covers new species.
- Long shell heredocs with quotes break in this environment's Bash tool:
  write edit scripts to a file and run them instead.

## Log

- 2026-10-15 (Claude, session 1): committed S5-S12 and the v1.2 feedback round
  on branch `summit/v12-feedback` (`ec17809`). S13: items 1-3 done as above.
  Verified: game-summit tier, stat parity (all rulesets incl. +5 levels),
  sandbox, badges and translate tests; API `summit-battles` tests on PGlite
  (migration 0019 applies); mechanics 164/164; web typecheck and host-adapter
  tests. Not yet run: full `npm run check`, web e2e, `test:rls`. Uncommitted.
- 2026-10-15 (Claude): Gen 1 index done. The first Sinnoh index run was corrupted
  (all 0%) because I rebuilt `dist` mid-run; its entries were removed and the run
  restarted. **Do not rebuild game-summit or battle-engine while
  summit:daily-index / summit:balance is running.** Gauntlet core landed in
  `packages/game-summit/src/gauntlet.ts` with tests (`gauntlet.test.ts`, 8 pass) and
  engine carry tests (`battle-engine/src/carry.test.ts`).
- 2026-10-15 (Claude, session 2 after limit reset): Sinnoh index done; schedules
  anchored to launch (Kanto Thu from 2026-11-05, Sinnoh Tue from 2026-11-03,
  gauntlet Sat/Sun from 2026-11-07) so they are not daily previews all November.
  Gauntlet balance: added `revive` to the content model. Next: root scripts,
  dex (item 5), set builder (item 6), then docs/gates.
- 2026-10-15 (Claude): S13 complete apart from owner tasks. Gauntlet gate PASS,
  dex, set builder, verification (API test with the real engine on PGlite),
  docs. Found and fixed a phone layout bug (tier picker in the shell's flex row
  squeezed the battle panel) and tier switching in practice/archive restoring
  the other tier's save. Nothing committed yet for S13; the S5-S12 work is
  commit `ec17809` on `summit/v12-feedback`.
- 2026-10-15 (Claude, final for this session; weekly limit reached): ALL S13 gates
  green: hard tier report PASS (34.9%), WebKit determinism PASS on rerun, e2e
  Summit 50 + v2 10 + leaderboard 8 + visual 126, unit suites green except the 10
  known Node 26 game-prefs failures. S13 work is UNCOMMITTED on branch
  `summit/v12-feedback` (ask the owner before committing). Next agent: item 10
  (per-challenge lazy content) is the only open engineering item; item 11 is the
  owner's. Optional polish: a gauntlet e2e that plays to the between-battle screen.
- 2026-10-15 (Codex): item 10 DONE. Added `@encore/game-summit/lazy`, generated
  snapshot loaders and conditional browser/eager providers (`workerd` takes
  precedence over `browser`, preserving synchronous API content). Challenge
  loads include all historical dependencies and gauntlet trainers; the generate
  worker skips description text. Vite shares 26 compact hashed JSON assets
  between page and worker. Direct replay/leaderboard pages wait for content;
  sandbox/Dex/Hall of Fame prepare the catalog; dev fixtures and determinism
  harness prepare content too. Home status reads saves without loading teams.
  Failed fetches and module loads can retry. Docs: both package/web READMEs,
  build plan follow-up and `.changeset/summit-lazy-challenge-content.md`.
  Verified: root `npx tsc -b`; game-summit 571 Vitest tests; related web suites
  120; seven targeted desktop browser checks (Kanto, gauntlet hub, Dex, custom
  sets, free battle, replay links, all 20 determinism journals). Free battle's
  first run was reset by a concurrent Vite config edit; isolated rerun passed
  in 29 seconds. Content check: 0 written, 37 frozen artifacts unchanged.
  Lint: 0 errors, the existing home `iso` dependency warning. Changed-file
  formatting and rules/ignore/version checks pass. Isolated production build
  includes public shell files: main 2,177/2,200 KB; Summit 507,539/680,000 bytes
  raw and 149,242/170,000 gzip; engine and legality budgets pass. All snapshots
  total 175,994 raw bytes; Red's four total 54,940 raw / 10,551 gzip bytes.
  No commits, shared migrations or deployment. Only owner item 11 remains.
- 2026-10-15 (Codex, owner-authorized release): committed all S13 work and lazy
  content as `b8e4398` on `summit/v12-feedback`. Ran migrations via direct
  connections: local applied 0015-0019; staging was already at 0019 and reapplied
  RLS; production applied 0019 before activating the prepared Worker version.
  All three now have 20 migration records (0000-0019), no pending migrations
  and no public tables lacking ENABLE + FORCE RLS. An existing checksum
  difference for unchanged migration 0007 was present on all three before this
  release; no historical migration was rewritten or replayed.
  Deployed at 100%: staging `2c1085a8-ca5b-45b6-8651-f3e564d9c7a4`
  (`https://staging.encore.casa`), production
  `4d66c34e-b935-4b5c-9fd6-da0ee0936d3c` (`https://encore.casa`). Both carry
  tag `summit-b8e4398`. Uploaded first, activated staging and smoke-tested it,
  then migrated/activated production. Preserved existing vars and secrets;
  optional server verification stays off. Preview is an undeployed template,
  not a configured database environment.
  Release validation: Node 22.23.3 full unit run 158 files, 1,321 passed / four
  skipped; API 100; RLS 16 (including real DB isolation); root typecheck,
  lint (nine existing warnings), changed-file formatting and drift checks.
  Workspace Vite 6.4.3 release build: main 2,192/2,200 KB; Summit 511,580 raw /
  150,641 gzip bytes; engine 2,068,243 / 442,138; legality 45,598 / 14,032, all
  within unchanged budgets. Both Wrangler dry runs pass; API metafile contains
  no simulator inputs. Live checks on each environment: health, release HTML,
  byte equality for the entry script, battle worker and all three generation
  pools; all difficulty boards; real browser practice starts in Gen 1, 3 and 4.
  Initial edge propagation misses cleared on repeat checks. Remaining owner
  work is listed above; no paid features were enabled.
- 2026-10-15: Opened the post-S13 player QoL track at
  [qol-backlog.md](qol-backlog.md) (claimable board + first-cut waves). No code
  changes in that commit path beyond docs.
