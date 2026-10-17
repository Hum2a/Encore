import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Opal, slot 5 of a 10-day gym circuit. */
export default {
  id: 'summit-opal',
  version: 1,
  name: "Opal's Gleam",
  blurb: 'A Gen 8 Fairy exhibition against Opal: Dynamax is not used.',
  series: 'throwback',
  tint: '#f8d8ee',
  ruleset: 'gen8',
  trainer: 'opal@1',
  location: 'ballonlea-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 5, of: 10 },
} satisfies ChallengeSource;
