import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Avery, slot 4 of a 5-day rival rotation. */
export default {
  id: 'summit-avery',
  version: 1,
  name: "Avery's Paper",
  blurb: 'A Gen 8 exhibition against Avery: Dynamax is not used.',
  series: 'throwback',
  tint: '#ddd6f4',
  ruleset: 'gen8',
  trainer: 'avery@1',
  location: 'postwick@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-07-03', days: 1, slot: 4, of: 5 },
} satisfies ChallengeSource;
