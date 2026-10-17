import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Nessa, slot 1 of a 10-day gym circuit. */
export default {
  id: 'summit-nessa',
  version: 1,
  name: "Nessa's Harbour",
  blurb: 'A Gen 8 Water exhibition against Nessa: Dynamax is not used.',
  series: 'throwback',
  tint: '#d4e7f6',
  ruleset: 'gen8',
  trainer: 'nessa@1',
  location: 'hulbury-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 1, of: 10 },
} satisfies ChallengeSource;
