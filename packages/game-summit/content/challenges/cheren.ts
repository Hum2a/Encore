import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Cheren, slot 0 of a 5-day rival rotation. */
export default {
  id: 'summit-cheren',
  version: 1,
  name: "Cheren's Drill",
  blurb: 'A Gen 5 exhibition against Cheren: abilities and items, no hidden power gimmick.',
  series: 'throwback',
  tint: '#d7e0ea',
  ruleset: 'gen5',
  trainer: 'cheren@1',
  location: 'nuvema-town@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-04-03', days: 1, slot: 0, of: 5 },
} satisfies ChallengeSource;
