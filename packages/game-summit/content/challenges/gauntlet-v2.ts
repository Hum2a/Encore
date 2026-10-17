import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Weekend gauntlet. Same Elite Four run; the pool now includes every Gen 1-3 starter line. */
export default {
  id: 'summit-gauntlet',
  version: 2,
  name: 'Indigo League Gauntlet',
  blurb: 'The Elite Four, then the Champion, back to back. HP and PP carry over.',
  series: 'gauntlet',
  tint: '#f6e7cf',
  ruleset: 'gen3',
  trainer: 'blue@1',
  location: 'indigo-plateau@1',
  pool: 'gen3-classic@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-01-01', weekdays: [6, 0] },
  gauntlet: {
    stages: ['lorelei@1', 'bruno@1', 'agatha@1', 'lance@1'],
    restore: 50,
    revive: 75,
  },
} satisfies ChallengeSource;
