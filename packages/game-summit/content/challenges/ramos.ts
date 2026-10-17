import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Ramos, slot 3 of an 8-day gym circuit. */
export default {
  id: 'summit-ramos',
  version: 1,
  name: "Ramos's Canopy",
  blurb:
    'A Gen 6 grass exhibition against Ramos: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#d8ecc8',
  ruleset: 'gen6',
  trainer: 'ramos@1',
  location: 'coumarine-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 3, of: 8 },
} satisfies ChallengeSource;
