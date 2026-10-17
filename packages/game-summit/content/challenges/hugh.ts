import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Hugh, slot 2 of a 5-day rival rotation. */
export default {
  id: 'summit-hugh',
  version: 1,
  name: "Hugh's Push",
  blurb: 'A Gen 5 exhibition against Hugh: abilities and items, no hidden power gimmick.',
  series: 'throwback',
  tint: '#f6d8cc',
  ruleset: 'gen5',
  trainer: 'hugh@1',
  location: 'nuvema-town@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-04-03', days: 1, slot: 2, of: 5 },
} satisfies ChallengeSource;
