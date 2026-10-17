import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Carmine, slot 2 of a 4-day rival rotation. */
export default {
  id: 'summit-carmine',
  version: 1,
  name: "Carmine's First Step",
  blurb: 'A Gen 9 exhibition against Carmine: Terastallizing is not used.',
  series: 'throwback',
  tint: '#f8e0d6',
  ruleset: 'gen9',
  trainer: 'carmine@1',
  location: 'cabo-poco@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-08-07', days: 1, slot: 2, of: 4 },
} satisfies ChallengeSource;
