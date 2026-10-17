import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Kieran, slot 3 of a 4-day rival rotation. */
export default {
  id: 'summit-kieran',
  version: 1,
  name: "Kieran's Climb",
  blurb: 'A Gen 9 exhibition against Kieran: Terastallizing is not used.',
  series: 'throwback',
  tint: '#dce8d4',
  ruleset: 'gen9',
  trainer: 'kieran@1',
  location: 'cabo-poco@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-08-07', days: 1, slot: 3, of: 4 },
} satisfies ChallengeSource;
