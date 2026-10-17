import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Dexio, slot 4 of a 6-day rival rotation. */
export default {
  id: 'summit-dexio',
  version: 1,
  name: "Dexio's Brief",
  blurb:
    'A Gen 6 exhibition against Dexio: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#d9e3f0',
  ruleset: 'gen6',
  trainer: 'dexio@1',
  location: 'vaniville-town@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-05-01', days: 1, slot: 4, of: 6 },
} satisfies ChallengeSource;
