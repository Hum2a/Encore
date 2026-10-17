import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Tierno, slot 2 of a 6-day rival rotation. */
export default {
  id: 'summit-tierno',
  version: 1,
  name: "Tierno's Beat",
  blurb:
    'A Gen 6 exhibition against Tierno: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#f8e6c0',
  ruleset: 'gen6',
  trainer: 'tierno@1',
  location: 'vaniville-town@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-05-01', days: 1, slot: 2, of: 6 },
} satisfies ChallengeSource;
