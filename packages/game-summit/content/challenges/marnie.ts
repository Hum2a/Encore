import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Marnie, slot 2 of a 5-day rival rotation. */
export default {
  id: 'summit-marnie',
  version: 1,
  name: "Marnie's Night",
  blurb: 'A Gen 8 exhibition against Marnie: Dynamax is not used.',
  series: 'throwback',
  tint: '#d8d0e4',
  ruleset: 'gen8',
  trainer: 'marnie@1',
  location: 'postwick@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-07-03', days: 1, slot: 2, of: 5 },
} satisfies ChallengeSource;
