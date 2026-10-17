import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same weekly slot as v1. `from` keeps the 28-day phase so archive weeks stay on v1. */
export default {
  id: 'summit-blue',
  version: 3,
  name: 'Blue at Indigo Plateau',
  blurb: "Trainer of the week: Red's rival wants a rematch.",
  series: 'trainer-of-the-week',
  tint: '#dde6fb',
  ruleset: 'gen3',
  trainer: 'blue@1',
  location: 'indigo-plateau@1',
  pool: 'gen3-classic@3',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-01-25', days: 7, slot: 3, of: 4 },
} satisfies ChallengeSource;
