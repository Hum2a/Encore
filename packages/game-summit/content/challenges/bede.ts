import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Bede, slot 1 of a 5-day rival rotation. */
export default {
  id: 'summit-bede',
  version: 1,
  name: "Bede's Gleam",
  blurb: 'A Gen 8 exhibition against Bede: Dynamax is not used.',
  series: 'throwback',
  tint: '#f6d6ee',
  ruleset: 'gen8',
  trainer: 'bede@1',
  location: 'postwick@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-07-03', days: 1, slot: 1, of: 5 },
} satisfies ChallengeSource;
