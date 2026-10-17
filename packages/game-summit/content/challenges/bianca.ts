import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Bianca, slot 1 of a 5-day rival rotation. */
export default {
  id: 'summit-bianca',
  version: 1,
  name: "Bianca's Field",
  blurb: 'A Gen 5 exhibition against Bianca: abilities and items, no hidden power gimmick.',
  series: 'throwback',
  tint: '#e7f3d8',
  ruleset: 'gen5',
  trainer: 'bianca@1',
  location: 'nuvema-town@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-04-03', days: 1, slot: 1, of: 5 },
} satisfies ChallengeSource;
