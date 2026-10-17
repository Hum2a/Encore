import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Hop, slot 0 of a 5-day rival rotation. */
export default {
  id: 'summit-hop',
  version: 1,
  name: "Hop's Wool",
  blurb: 'A Gen 8 exhibition against Hop: Dynamax is not used.',
  series: 'throwback',
  tint: '#e6f0c8',
  ruleset: 'gen8',
  trainer: 'hop@1',
  location: 'postwick@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-07-03', days: 1, slot: 0, of: 5 },
} satisfies ChallengeSource;
