import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same weekly slot as v1. `from` keeps the 28-day phase so archive weeks stay on v1. */
export default {
  id: 'summit-lance',
  version: 3,
  name: "Lance at Dragon's Den",
  blurb: 'Trainer of the week: six drawn by role against Lance and his dragons.',
  series: 'trainer-of-the-week',
  tint: '#dceefa',
  ruleset: 'gen3',
  trainer: 'lance@1',
  location: 'dragons-den@1',
  pool: 'gen3-classic@3',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-01-25', days: 7, slot: 0, of: 4 },
} satisfies ChallengeSource;
