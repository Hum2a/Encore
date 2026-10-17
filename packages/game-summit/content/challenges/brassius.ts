import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Brassius, slot 1 of an 8-day gym circuit. */
export default {
  id: 'summit-brassius',
  version: 1,
  name: "Brassius's Grove",
  blurb: 'A Gen 9 grass exhibition against Brassius: Terastallizing is not used.',
  series: 'throwback',
  tint: '#e3f2d6',
  ruleset: 'gen9',
  trainer: 'brassius@1',
  location: 'artazon-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 1, of: 8 },
} satisfies ChallengeSource;
