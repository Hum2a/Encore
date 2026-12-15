import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Maylene, slot 2 of an 8-day gym circuit. */
export default {
  id: 'summit-maylene',
  version: 1,
  name: "Maylene's Form",
  blurb:
    'A Gen 4 fighting exhibition against Maylene: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#f4d8c8',
  ruleset: 'gen4',
  trainer: 'maylene@1',
  location: 'veilstone-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 2, of: 8 },
} satisfies ChallengeSource;
