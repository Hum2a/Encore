import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Lillie, slot 2 of a 3-day rival rotation. One Ultra battle. */
export default {
  id: 'summit-lillie',
  version: 1,
  name: "Lillie's Stand",
  blurb: 'A Gen 7 exhibition against Lillie: Z-moves are not used.',
  series: 'throwback',
  tint: '#f8efe6',
  ruleset: 'gen7',
  trainer: 'lillie@1',
  location: 'iki-town@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-06-05', days: 1, slot: 2, of: 3 },
} satisfies ChallengeSource;
