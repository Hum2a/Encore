import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Grusha, slot 7 of an 8-day gym circuit. */
export default {
  id: 'summit-grusha',
  version: 1,
  name: "Grusha's Peak",
  blurb: 'A Gen 9 ice exhibition against Grusha: Terastallizing is not used.',
  series: 'throwback',
  tint: '#e4f2f8',
  ruleset: 'gen9',
  trainer: 'grusha@1',
  location: 'glaseado-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 7, of: 8 },
} satisfies ChallengeSource;
