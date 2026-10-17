import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Tulip, slot 6 of an 8-day gym circuit. */
export default {
  id: 'summit-tulip',
  version: 1,
  name: "Tulip's Reading",
  blurb: 'A Gen 9 psychic exhibition against Tulip: Terastallizing is not used.',
  series: 'throwback',
  tint: '#f6e0ee',
  ruleset: 'gen9',
  trainer: 'tulip@1',
  location: 'alfornada-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 6, of: 8 },
} satisfies ChallengeSource;
