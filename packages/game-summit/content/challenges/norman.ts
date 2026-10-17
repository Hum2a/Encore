import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Norman, slot 4 of an 8-day gym circuit. */
export default {
  id: 'summit-norman',
  version: 1,
  name: "Norman's Pace",
  blurb: 'A Gen 3 normal exhibition against Norman: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#f3ead8',
  ruleset: 'gen3',
  trainer: 'norman@1',
  location: 'petalburg-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 4, of: 8 },
} satisfies ChallengeSource;
