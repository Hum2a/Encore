import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Roark, slot 0 of an 8-day gym circuit. */
export default {
  id: 'summit-roark',
  version: 1,
  name: "Roark's Ore",
  blurb: 'A Gen 4 rock exhibition against Roark: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#e6e0d4',
  ruleset: 'gen4',
  trainer: 'roark@1',
  location: 'oreburgh-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 0, of: 8 },
} satisfies ChallengeSource;
