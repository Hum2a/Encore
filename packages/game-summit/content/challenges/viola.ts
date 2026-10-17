import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Viola, slot 0 of an 8-day gym circuit. */
export default {
  id: 'summit-viola',
  version: 1,
  name: "Viola's Pattern",
  blurb:
    'A Gen 6 bug exhibition against Viola: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#e4f0c8',
  ruleset: 'gen6',
  trainer: 'viola@1',
  location: 'santalune-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 0, of: 8 },
} satisfies ChallengeSource;
