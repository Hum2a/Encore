import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Benga, slot 4 of a 5-day rival rotation. */
export default {
  id: 'summit-benga',
  version: 1,
  name: "Benga's Spar",
  blurb: 'A Gen 5 exhibition against Benga: abilities and items, no hidden power gimmick.',
  series: 'throwback',
  tint: '#efe3cc',
  ruleset: 'gen5',
  trainer: 'benga@1',
  location: 'nuvema-town@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-04-03', days: 1, slot: 4, of: 5 },
} satisfies ChallengeSource;
