import type { ChallengeSource } from '../../src/registry/schemas.js';

export default {
  id: 'summit-karen',
  version: 3,
  name: "Karen's Favourites",
  blurb: 'An expanded rotation against Johto Elite Four trainer Karen, under Gen 3 rules.',
  series: 'trainer-of-the-week',
  ruleset: 'gen3',
  trainer: 'karen@1',
  location: 'indigo-plateau@1',
  pool: 'gen3-expanded@3',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2026-12-15' },
} satisfies ChallengeSource;
