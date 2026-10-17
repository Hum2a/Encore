import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Nanu, slot 8 of an 11-day trial circuit. */
export default {
  id: 'summit-nanu',
  version: 1,
  name: "Nanu's Beat",
  blurb: 'A Gen 7 dark exhibition against Nanu: Z-moves are not used.',
  series: 'throwback',
  tint: '#dcd8e6',
  ruleset: 'gen7',
  trainer: 'nanu@1',
  location: 'po-town@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 8, of: 11 },
} satisfies ChallengeSource;
