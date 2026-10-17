import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Candice, slot 6 of an 8-day gym circuit. */
export default {
  id: 'summit-candice',
  version: 1,
  name: "Candice's Drift",
  blurb: 'A Gen 4 ice exhibition against Candice: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#d8e8f4',
  ruleset: 'gen4',
  trainer: 'candice@1',
  location: 'snowpoint-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 6, of: 8 },
} satisfies ChallengeSource;
