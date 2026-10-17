import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Erika, every Thursday. */
export default {
  id: 'summit-erika',
  version: 1,
  name: "Erika's Garden",
  blurb: 'A Gen 1 grass exhibition against Erika: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#dcefd4',
  ruleset: 'gen1',
  trainer: 'erika@1',
  location: 'celadon-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-01', weekdays: [4] },
} satisfies ChallengeSource;
