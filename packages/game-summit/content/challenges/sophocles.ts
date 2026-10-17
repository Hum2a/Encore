import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Sophocles, slot 6 of an 11-day trial circuit. */
export default {
  id: 'summit-sophocles',
  version: 1,
  name: "Sophocles' Dome",
  blurb: 'A Gen 7 electric exhibition against Sophocles: Z-moves are not used.',
  series: 'throwback',
  tint: '#f6efc4',
  ruleset: 'gen7',
  trainer: 'sophocles@1',
  location: 'hokulani-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 6, of: 11 },
} satisfies ChallengeSource;
