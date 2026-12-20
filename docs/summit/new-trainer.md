# New Summit trainer or challenge

Use this when an agent should add a trainer, a place, or a challenge. Sets in a pool are a different job: [generate-sets.md](generate-sets.md).

The compiler freezes whatever you author. The catalog, hub, and leaderboard read `src/generated/challenges.json`. No app route, no new `gameId` registration, and no engine change.

## Paste this

```text
Add a Summit trainer and challenge. Read docs/summit/new-trainer.md and follow it exactly.

Trainer: <new id, or an existing trainer@1>
Place: <existing location id, or a new one>
Pool: <gen3-classic@1 | gen3-expanded@3 | gen9-world-tour@1 | ...>
Player team: <role-balanced 6 | random-n 6 | draft 9 keep 6 | themed type Water | fixed set ids>
Schedule: <daily | weekly weekdays | rotation slot of N | explicit dates> from <YYYY-MM-DD UTC, in the future>
Series: <classic | trainer-of-the-week | weekly-twist | draft | gauntlet | event | throwback>
Name and blurb: <ours, one line each>

Exhibition team only. Do not copy a cartridge battle. Do not edit src/generated or an older challenge file. Pin trainer, location, and pool with @version. Stop if a move, ability, or item is not already covered.
```

## Trainer

Two files. The `id` must match the `.ts` file name.

`content/trainers/<id>.ts`

```ts
export default {
  id: 'karen',
  version: 1,
  name: 'Karen',
  sprite: 'karen',
  ruleset: 'gen3',
  team: 'karen.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.1 } },
  lines: {
    intro: 'Bring your favourites. Let us see what they can do together.',
    outro: 'A good team is more than its strongest member.',
  },
} satisfies TrainerSource;
```

`content/trainers/<id>.txt` is 1 to 6 Showdown sets, same ruleset as the trainer. Slot 0 is the first set and the usual lead. `lead.policy` may be `fixed`, `random-seeded`, or `ai-counter`.

AI profiles: `greedy`, `heuristic` (optional `mistake` from 0 to 1), `random`, `scripted`. Medium uses this AI. Easy and hard already have defaults. Set `tiers` on the challenge only when this trainer should differ.

Lines are Encore wording, ASCII hyphens, not a quote from a game. `win` and `lose` are optional.

`sprite` is a Showdown trainer id (`karen`, `red-gen3`). `summit:assets` mirrors it. If every fallback 404s, pick another id or stop.

A trainer file is the latest source. Bump `version` in that same `.ts` when the team or lines change. Leave `trainer-<id>-v<old>.json` in `src/generated`. Challenges keep the old pin until a new challenge version says `<id>@<new>`.

`content/trainers/_drafts/` is import scratch. Never compiled. `npm run summit:import` writes drafts; curate by hand before anything is a real trainer file.

## Place

Reuse a location when the stage fits. New file `content/locations/<id>.ts`, `id` matching the file name.

Stages with art: `snow-peak`, `cave`, `arena`, `sea`, `meadow`. Any other stage id draws a plain gradient.

Palette keys: `sky`, `horizon`, `ground`, `accent`, `ink` (`#rrggbb`). Overlays: `snowfall`, `rain`, `sandstorm`, `sunlight`, `fog`, each with `intensity` `light` | `medium` | `heavy` and `reducedMotion` `hide` | `static`.

## Challenge

One file per frozen version: `content/challenges/<file>.ts`. The file name does not have to match the id. The id must be `summit` or `summit-<words>`.

```ts
export default {
  id: 'summit-karen',
  version: 1,
  name: "Karen's Favourites",
  blurb: 'An expanded rotation against Johto Elite Four trainer Karen, under Gen 3 rules.',
  series: 'trainer-of-the-week',
  tint: '#e7e0f4',
  ruleset: 'gen3',
  trainer: 'karen@1',
  location: 'indigo-plateau@1',
  pool: 'gen3-expanded@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2026-11-16' },
} satisfies ChallengeSource;
```

Pins are exact: `karen@1`, `indigo-plateau@1`, `gen3-expanded@3`. The trainer, pool, and any gauntlet stage must use the challenge's ruleset.

`teamSize` must equal the strategy size.

| Strategy        | Shape                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------ |
| `random-n`      | `{ kind: 'random-n', n: 6 }`                                                               |
| `role-balanced` | `{ kind: 'role-balanced', n: 6 }`                                                          |
| `themed`        | `{ kind: 'themed', n: 6, theme: { kind: 'type', type: 'Water' } }` or `generation` / `tag` |
| `draft`         | `{ kind: 'draft', offer: 12, pick: 6 }` and `teamSize: 6`                                  |
| `fixed`         | `{ kind: 'fixed', setIds: ['gyarados', ...] }` ids that exist in that pool version         |

| Schedule                    | Shape                                                                  |
| --------------------------- | ---------------------------------------------------------------------- |
| Every UTC day from a date   | `{ kind: 'daily', from: 'YYYY-MM-DD' }`                                |
| Some weekdays (0 is Sunday) | `{ kind: 'weekly', from, weekdays: [6, 0] }`                           |
| A block in a rotation       | `{ kind: 'rotation', from, days: 7, slot: 0, of: 4 }` with `slot < of` |
| Only listed dates           | `{ kind: 'dates', dates: ['YYYY-MM-DD'] }`                             |

`from` is the first UTC day this version is live. A later version of the same id needs a later `from`. Old archive dates keep the older file. Do not edit a challenge file whose version is already frozen. Add `content/challenges/<name>-v<N>.ts` with the same `id` and the next `version`.

Series chips: `classic`, `draft`, `trainer-of-the-week`, `weekly-twist`, `event`, `throwback`, `gauntlet`. `tint` is a pastel `#rrggbb` for the home card.

Modifiers, only when the challenge needs a rule: `speciesClause`, `sleepClause`, `itemClause`, `inverse`, `startingWeather` (`raindance`, `sandstorm`, `hail`, `sunnyday`, `snow`), `randomFoe`, `levelOverride`.

Gauntlet: `trainer` is the last opponent. `gauntlet.stages` is the earlier trainers (`lorelei@1`, ...), 1 to 6. `restore` and `revive` are percents of max HP between battles.

## Steps

1. Reuse a pool version that already exists. If the six need new species, follow [generate-sets.md](generate-sets.md) first and pin that new pool version.
2. Add the trainer `.ts` and `.txt`, or name an existing `trainer@n`.
3. Add a location only when none of the current stages fit.
4. Add the challenge file with a future `schedule.from`.
5. `npm run summit:assets` (network; trainer sprite and any new species).
6. `npm run summit:content`
7. `npm run summit:daily-index -- --challenge summit-<name> --start <from> --days 14 --battles 40`
8. `npm run summit:balance -- --challenge summit-<name> --days 14 --battles 40`

Read the changelog line `summit:content` appends. If it reports a missing description or a mechanic that is not `covered`, fill the text or swap the set. Do not pass `--seed-coverage` to ship.

## Do not

- Edit `src/generated`.
- Import `@pkmn/sim` outside the Node compiler.
- Use `Math.random` or `Date.now`.
- Copy a cartridge team, another product's pool, or its sentences.
- Start the new schedule on a date that is already today or in the past.
- Register the challenge in the web app. The generated catalog is the list.
