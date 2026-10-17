import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Clemont, slot 4 of an 8-day gym circuit. */
export default {
  id: 'summit-clemont',
  version: 1,
  name: "Clemont's Circuit",
  blurb:
    'A Gen 6 electric exhibition against Clemont: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#f4ecc0',
  ruleset: 'gen6',
  trainer: 'clemont@1',
  location: 'lumiose-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 4, of: 8 },
} satisfies ChallengeSource;
