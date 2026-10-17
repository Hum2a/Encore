import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Hau, slot 0 of a 3-day rival rotation. */
export default {
  id: 'summit-hau',
  version: 1,
  name: "Hau's Shore",
  blurb: 'A Gen 7 exhibition against Hau: Z-moves are not used.',
  series: 'throwback',
  tint: '#f4f0c8',
  ruleset: 'gen7',
  trainer: 'hau@1',
  location: 'iki-town@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-06-05', days: 1, slot: 0, of: 3 },
} satisfies ChallengeSource;
