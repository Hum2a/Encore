import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Hapu, slot 10 of an 11-day trial circuit. */
export default {
  id: 'summit-hapu',
  version: 1,
  name: "Hapu's Cut",
  blurb: 'A Gen 7 ground exhibition against Hapu: Z-moves are not used.',
  series: 'throwback',
  tint: '#f0e2c8',
  ruleset: 'gen7',
  trainer: 'hapu@1',
  location: 'poni-canyon@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 10, of: 11 },
} satisfies ChallengeSource;
