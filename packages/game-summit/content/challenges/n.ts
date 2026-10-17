import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): N, slot 3 of a 5-day rival rotation. */
export default {
  id: 'summit-n',
  version: 1,
  name: "N's Formula",
  blurb: 'A Gen 5 exhibition against N: abilities and items, no hidden power gimmick.',
  series: 'throwback',
  tint: '#e6e4ef',
  ruleset: 'gen5',
  trainer: 'n@1',
  location: 'nuvema-town@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-04-03', days: 1, slot: 3, of: 5 },
} satisfies ChallengeSource;
