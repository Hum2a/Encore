import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Kiawe, slot 3 of an 11-day trial circuit. */
export default {
  id: 'summit-kiawe',
  version: 1,
  name: "Kiawe's Wela",
  blurb: 'A Gen 7 fire exhibition against Kiawe: Z-moves are not used.',
  series: 'throwback',
  tint: '#f8d8cc',
  ruleset: 'gen7',
  trainer: 'kiawe@1',
  location: 'wela-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 3, of: 11 },
} satisfies ChallengeSource;
