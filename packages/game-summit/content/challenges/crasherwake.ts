import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Crasher Wake, slot 3 of an 8-day gym circuit. */
export default {
  id: 'summit-crasherwake',
  version: 1,
  name: "Wake's Flood",
  blurb:
    'A Gen 4 water exhibition against Crasher Wake: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#d4eaf4',
  ruleset: 'gen4',
  trainer: 'crasherwake@1',
  location: 'pastoria-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 3, of: 8 },
} satisfies ChallengeSource;
