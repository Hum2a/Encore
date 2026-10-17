import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Wulfric, slot 7 of an 8-day gym circuit. */
export default {
  id: 'summit-wulfric',
  version: 1,
  name: "Wulfric's Peak",
  blurb:
    'A Gen 6 ice exhibition against Wulfric: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#d8e8f4',
  ruleset: 'gen6',
  trainer: 'wulfric@1',
  location: 'snowbelle-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 7, of: 8 },
} satisfies ChallengeSource;
