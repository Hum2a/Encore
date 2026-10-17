import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Kofu, slot 3 of an 8-day gym circuit. */
export default {
  id: 'summit-kofu',
  version: 1,
  name: "Kofu's Current",
  blurb: 'A Gen 9 water exhibition against Kofu: Terastallizing is not used.',
  series: 'throwback',
  tint: '#d4eef6',
  ruleset: 'gen9',
  trainer: 'kofu@1',
  location: 'cascarrafa-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 3, of: 8 },
} satisfies ChallengeSource;
