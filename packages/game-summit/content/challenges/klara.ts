import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Klara, slot 3 of a 5-day rival rotation. */
export default {
  id: 'summit-klara',
  version: 1,
  name: "Klara's Dose",
  blurb: 'A Gen 8 exhibition against Klara: Dynamax is not used.',
  series: 'throwback',
  tint: '#f6d4dc',
  ruleset: 'gen8',
  trainer: 'klara@1',
  location: 'postwick@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-07-03', days: 1, slot: 3, of: 5 },
} satisfies ChallengeSource;
