import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Mallow, slot 4 of an 11-day trial circuit. */
export default {
  id: 'summit-mallow',
  version: 1,
  name: "Mallow's Canopy",
  blurb: 'A Gen 7 grass exhibition against Mallow: Z-moves are not used.',
  series: 'throwback',
  tint: '#d8ecd8',
  ruleset: 'gen7',
  trainer: 'mallow@1',
  location: 'lush-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 4, of: 11 },
} satisfies ChallengeSource;
