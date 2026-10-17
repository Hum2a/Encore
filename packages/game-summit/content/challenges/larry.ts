import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Larry, slot 4 of an 8-day gym circuit. */
export default {
  id: 'summit-larry',
  version: 1,
  name: "Larry's Shift",
  blurb: 'A Gen 9 normal exhibition against Larry: Terastallizing is not used.',
  series: 'throwback',
  tint: '#f4efe2',
  ruleset: 'gen9',
  trainer: 'larry@1',
  location: 'medali-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 4, of: 8 },
} satisfies ChallengeSource;
