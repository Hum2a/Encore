import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Flagship daily. Same Red battle; the pool now includes every Gen 1-3 starter line. */
export default {
  id: 'summit',
  version: 3,
  name: "Red's Classic",
  blurb: "Six random Pokémon against Red's full team at the top of Mt. Silver.",
  series: 'classic',
  tint: '#fde2e1',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@3',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2027-02-01' },
} satisfies ChallengeSource;
