import type { ChallengeSource } from '../../src/registry/schemas.js';

/** The flagship daily (game id `summit`): Red at Mt. Silver (Appendix A.3). */
export default {
  id: 'summit',
  version: 1,
  name: "Red's Classic",
  blurb: "Six random Pokémon against Red's full team at the top of Mt. Silver.",
  series: 'classic',
  tint: '#fde2e1',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2026-11-01' },
} satisfies ChallengeSource;
