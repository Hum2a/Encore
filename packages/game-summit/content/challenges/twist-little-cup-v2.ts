import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same twist slot as v1. Unevolved starters from Generations 1-3 join the cup. */
export default {
  id: 'summit-little-cup',
  version: 2,
  name: 'Little Cup on Route 30',
  blurb:
    'Weekly twist: level 5 Pokémon that have not evolved yet, against a youngster who means it.',
  series: 'weekly-twist',
  tint: '#fff5c9',
  ruleset: 'gen3',
  trainer: 'joey@1',
  location: 'route-30@1',
  pool: 'gen3-little-cup@2',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 5,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-01-11', days: 7, slot: 1, of: 5 },
} satisfies ChallengeSource;
