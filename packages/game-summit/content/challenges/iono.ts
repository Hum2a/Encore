import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Iono, slot 2 of an 8-day gym circuit. */
export default {
  id: 'summit-iono',
  version: 1,
  name: "Iono's Signal",
  blurb: 'A Gen 9 electric exhibition against Iono: Terastallizing is not used.',
  series: 'throwback',
  tint: '#f7f3c4',
  ruleset: 'gen9',
  trainer: 'iono@1',
  location: 'levincia-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 2, of: 8 },
} satisfies ChallengeSource;
