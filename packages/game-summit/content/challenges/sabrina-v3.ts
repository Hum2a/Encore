import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Sabrina v3. Saturdays, one day after v2. */
export default {
  id: 'summit-sabrina',
  version: 3,
  name: "Sabrina's Focus",
  blurb: 'A Gen 1 psychic exhibition against Sabrina: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#f0dce8',
  ruleset: 'gen1',
  trainer: 'sabrina@3',
  location: 'saffron-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-03', weekdays: [6] },
} satisfies ChallengeSource;
