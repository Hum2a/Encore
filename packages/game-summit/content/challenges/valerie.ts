import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Valerie, slot 5 of an 8-day gym circuit. */
export default {
  id: 'summit-valerie',
  version: 1,
  name: "Valerie's Mist",
  blurb:
    'A Gen 6 fairy exhibition against Valerie: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#f6dce8',
  ruleset: 'gen6',
  trainer: 'valerie@1',
  location: 'laverre-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 5, of: 8 },
} satisfies ChallengeSource;
