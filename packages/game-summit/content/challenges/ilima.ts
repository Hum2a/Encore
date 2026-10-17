import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Ilima, slot 0 of an 11-day trial circuit. */
export default {
  id: 'summit-ilima',
  version: 1,
  name: "Ilima's Yard",
  blurb: 'A Gen 7 normal exhibition against Ilima: Z-moves are not used.',
  series: 'throwback',
  tint: '#e4e0d4',
  ruleset: 'gen7',
  trainer: 'ilima@1',
  location: 'ilima-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 0, of: 11 },
} satisfies ChallengeSource;
