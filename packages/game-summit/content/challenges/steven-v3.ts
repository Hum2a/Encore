import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same weekly slot as v1. `from` keeps the 28-day phase so archive weeks stay on v1. */
export default {
  id: 'summit-steven',
  version: 3,
  name: 'Steven at Granite Cave',
  blurb: "Trainer of the week: break through Steven's wall of steel.",
  series: 'trainer-of-the-week',
  tint: '#e3e7ee',
  ruleset: 'gen3',
  trainer: 'steven@1',
  location: 'granite-cave@1',
  pool: 'gen3-classic@3',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-01-25', days: 7, slot: 1, of: 4 },
} satisfies ChallengeSource;
