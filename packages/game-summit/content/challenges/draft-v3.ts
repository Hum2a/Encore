import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Draft daily. Same offer size; the pool now includes every Gen 1-3 starter line. */
export default {
  id: 'summit-draft',
  version: 3,
  name: "Red's Draft",
  blurb: 'Daily draft: twelve Pokémon on offer, keep six, then climb to Red.',
  series: 'draft',
  tint: '#fdeccc',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@3',
  teamStrategy: { kind: 'draft', offer: 12, pick: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2027-02-01' },
} satisfies ChallengeSource;
