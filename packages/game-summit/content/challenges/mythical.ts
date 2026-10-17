import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Weekly mythical exhibition. The pool is only species with covered abilities. */
export default {
  id: 'summit-mythical',
  version: 1,
  name: 'Mythical guests',
  blurb: 'A weekly Gen 9 exhibition. Your six are drawn from a small mythical roster.',
  series: 'event',
  tint: '#efe6f4',
  ruleset: 'gen9',
  trainer: 'leon@1',
  location: 'wyndon-stadium@1',
  pool: 'gen9-mythical@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-07', weekdays: [0] },
} satisfies ChallengeSource;
