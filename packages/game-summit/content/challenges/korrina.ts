import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Korrina, slot 2 of an 8-day gym circuit. */
export default {
  id: 'summit-korrina',
  version: 1,
  name: "Korrina's Stance",
  blurb:
    'A Gen 6 fighting exhibition against Korrina: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#f0d4c8',
  ruleset: 'gen6',
  trainer: 'korrina@1',
  location: 'shalour-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 2, of: 8 },
} satisfies ChallengeSource;
