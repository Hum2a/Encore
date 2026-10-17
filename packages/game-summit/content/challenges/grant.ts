import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Grant, slot 1 of an 8-day gym circuit. */
export default {
  id: 'summit-grant',
  version: 1,
  name: "Grant's Cliff",
  blurb:
    'A Gen 6 rock exhibition against Grant: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#e6e0d4',
  ruleset: 'gen6',
  trainer: 'grant@1',
  location: 'cyllage-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 1, of: 8 },
} satisfies ChallengeSource;
