import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Hala, slot 1 of an 11-day trial circuit. */
export default {
  id: 'summit-hala',
  version: 1,
  name: "Hala's Ring",
  blurb: 'A Gen 7 fighting exhibition against Hala: Z-moves are not used.',
  series: 'throwback',
  tint: '#f0d4c8',
  ruleset: 'gen7',
  trainer: 'hala@1',
  location: 'melemele-kahuna@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 1, of: 11 },
} satisfies ChallengeSource;
