import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Acerola, slot 7 of an 11-day trial circuit. */
export default {
  id: 'summit-acerola',
  version: 1,
  name: "Acerola's Aisle",
  blurb: 'A Gen 7 ghost exhibition against Acerola: Z-moves are not used.',
  series: 'throwback',
  tint: '#e4d8f0',
  ruleset: 'gen7',
  trainer: 'acerola@1',
  location: 'megamart-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 7, of: 11 },
} satisfies ChallengeSource;
