import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Kabu, slot 2 of a 10-day gym circuit. */
export default {
  id: 'summit-kabu',
  version: 1,
  name: "Kabu's Forge",
  blurb: 'A Gen 8 Fire exhibition against Kabu: Dynamax is not used.',
  series: 'throwback',
  tint: '#f8dcc8',
  ruleset: 'gen8',
  trainer: 'kabu@1',
  location: 'motostoke-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 2, of: 10 },
} satisfies ChallengeSource;
