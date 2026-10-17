import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Lana, slot 2 of an 11-day trial circuit. */
export default {
  id: 'summit-lana',
  version: 1,
  name: "Lana's Brook",
  blurb: 'A Gen 7 water exhibition against Lana: Z-moves are not used.',
  series: 'throwback',
  tint: '#d4e8f4',
  ruleset: 'gen7',
  trainer: 'lana@1',
  location: 'brooklet-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 2, of: 11 },
} satisfies ChallengeSource;
