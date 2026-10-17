import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Mina, slot 9 of an 11-day trial circuit. */
export default {
  id: 'summit-mina',
  version: 1,
  name: "Mina's Pigment",
  blurb: 'A Gen 7 fairy exhibition against Mina: Z-moves are not used.',
  series: 'throwback',
  tint: '#f6dcec',
  ruleset: 'gen7',
  trainer: 'mina@1',
  location: 'seafolk-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 9, of: 11 },
} satisfies ChallengeSource;
