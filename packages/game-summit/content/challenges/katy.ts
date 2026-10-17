import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Katy, slot 0 of an 8-day gym circuit. */
export default {
  id: 'summit-katy',
  version: 1,
  name: "Katy's Shells",
  blurb: 'A Gen 9 bug exhibition against Katy: Terastallizing is not used.',
  series: 'throwback',
  tint: '#e4f0c8',
  ruleset: 'gen9',
  trainer: 'katy@1',
  location: 'cortondo-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 0, of: 8 },
} satisfies ChallengeSource;
