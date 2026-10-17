import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Gladion, slot 1 of a 3-day rival rotation. */
export default {
  id: 'summit-gladion',
  version: 1,
  name: "Gladion's Mask",
  blurb: 'A Gen 7 exhibition against Gladion: Z-moves are not used.',
  series: 'throwback',
  tint: '#d5d8e6',
  ruleset: 'gen7',
  trainer: 'gladion@1',
  location: 'iki-town@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-06-05', days: 1, slot: 1, of: 3 },
} satisfies ChallengeSource;
