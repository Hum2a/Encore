import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 8): Galar League. Every fully evolved Galar Pokémon is in
 * the pool, including the Galarian regional forms. Wednesdays from the cut-over.
 */
export default {
  id: 'summit-galar',
  version: 1,
  name: 'Galar League',
  blurb: 'Gen 8 rules against Leon: every fully evolved Galar Pokémon can appear.',
  series: 'throwback',
  tint: '#e8dcc8',
  ruleset: 'gen8',
  trainer: 'leon-galar@1',
  location: 'wyndon-stadium@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-07-07', weekdays: [3] },
} satisfies ChallengeSource;
