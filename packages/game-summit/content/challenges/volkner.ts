import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Volkner, slot 7 of an 8-day gym circuit. */
export default {
  id: 'summit-volkner',
  version: 1,
  name: "Volkner's Spark",
  blurb:
    'A Gen 4 electric exhibition against Volkner: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#f6efc4',
  ruleset: 'gen4',
  trainer: 'volkner@1',
  location: 'sunyshore-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 7, of: 8 },
} satisfies ChallengeSource;
