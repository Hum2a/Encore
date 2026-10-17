# Generate more Summit sets

Use this when an agent should add Pokémon sets to Summit. The compiler already checks legality, text, sprites and mechanics. The agent's job is legal Showdown text plus a new frozen version. It does not edit old snapshots.

Full compiler notes: [packages/game-summit/README.md](../../packages/game-summit/README.md).

## Paste this

```text
Add Summit sets. Read docs/summit/generate-sets.md and follow it exactly.

Pool: <gen3-expanded | gen9-world-tour | new id>
Ruleset: <gen3 | gen9 | ...>
Goal: <about 12 new sets, a themed rotation, or a new challenge>
Schedule cut-over: <YYYY-MM-DD, a future UTC day>
Challenges that should use the new sets: <summit-karen, or "new challenge only">

Write Showdown sets into the pool file, bump the header version, fill only missing Encore text, then run the commands in that doc. Do not edit src/generated. Do not change a challenge version that is already frozen. Stop and report if a set needs a mechanic that is not already covered.
```

## What "a set" is

One Pokémon is one Showdown block in `packages/game-summit/content/pools/<id>.txt`. The first comment is the file header. A comment directly above a block is that set's metadata.

```text
# id: gen3-expanded | ruleset: gen3 | version: 4

# tags: special, speed | weight: 1
Jolteon @ Magnet
Ability: Volt Absorb
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Thunder Wave
- Shadow Ball
- Substitute
```

- `id` defaults to the species slug. Set it when the same species appears twice.
- `tags` feed themed and role strategies. `weight` is the `random-n` pick weight (default 1).
- `##` lines are notes and are ignored.
- Level defaults to 100, IVs to 31, EVs to 0. Every set needs `Ability:`, a nature, and 1 to 4 moves.
- Teams are Encore exhibitions. Do not copy a cartridge battle, another product's pool, or its wording.

Current pools: `gen1-kanto`, `gen3-classic`, `gen3-expanded`, `gen3-little-cup`, `gen4-sinnoh`, `gen9-world-tour`.

## Rules the agent must keep

- Never edit `packages/game-summit/src/generated/`. `npm run summit:content` writes it. A changed frozen version is refused until the header `version` is higher.
- Old pool files stay the latest source. Bump `version` in that same `.txt`. The previous `pool-<id>-v<N>.json` stays for archive dates.
- A challenge file is one frozen version. To use a new pool, add `content/challenges/<name>-v<N>.ts` with the same `id`, the next `version`, `pool: '<id>@<N>'`, and a later `schedule.from`. Do not edit the older challenge file.
- Prefer abilities, items and moves already marked `covered` in `src/mechanics-coverage.json`. A missing or `pending` entry fails the freeze. Do not pass `--seed-coverage` unless the task is to add a mechanics fixture in `packages/battle-engine`.
- Descriptions are ours, one short line, ASCII hyphens only, in `content/text/<ruleset>/{species,abilities,items,moves}.ts`.
- No `Math.random` or `Date.now`. No `@pkmn/sim` import outside the Node compiler.

## Steps

1. Copy the nearest legal set in the same pool and change species, item, ability, EVs, nature and moves. Stay inside that file's `ruleset`.
2. Bump the header `version` above the latest frozen pool of that id.
3. `npm run summit:pool-scaffold -- packages/game-summit/content/pools/<id>.txt`
4. Fill every line it prints under Missing species/ability/item/move text. Leave covered mechanics alone. If it prints Coverage missing or Coverage pending, either swap the set for something already covered or stop.
5. `npm run summit:assets` (needs the network; mirrors new sprites).
6. `npm run summit:content`
7. If a live challenge should roll the new sets, add the next challenge source file and a future UTC `schedule.from`. New challenge ids use `summit-<name>` and need no app code.
8. `npm run summit:daily-index -- --challenge <id> --start <from> --days 14 --battles 40`
9. `npm run summit:balance -- --challenge <id> --days 14 --battles 40`

`summit:content` appends the changelog line. Read it and the scaffold output before calling the work done.

## New pool instead of more sets

New file `content/pools/<id>.txt` with a new `id`, `version: 1`, and a ruleset that already exists (`gen1` through `gen9`). Add `content/text/<ruleset>/` if that folder is missing. Point only new challenges at `<id>@1`. Gen 1-2 sets use DVs and stat experience, not the Gen 3 EV block.
