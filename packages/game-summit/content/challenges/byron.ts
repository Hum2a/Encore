import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Byron, slot 5 of an 8-day gym circuit. */
export default {
  id: 'summit-byron',
  version: 1,
  name: "Byron's Hull",
  blurb: 'A Gen 4 steel exhibition against Byron: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#e0e6ea',
  ruleset: 'gen4',
  trainer: 'byron@1',
  location: 'canalave-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 5, of: 8 },
} satisfies ChallengeSource;
