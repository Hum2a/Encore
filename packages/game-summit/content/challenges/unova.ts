import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 5): Unova League. Every fully evolved Unova Pokémon is in
 * the pool. Mondays from the cut-over.
 */
export default {
  id: 'summit-unova',
  version: 1,
  name: 'Unova League',
  blurb: 'Gen 5 rules against Alder: every fully evolved Unova Pokémon can appear.',
  series: 'throwback',
  tint: '#d5ebe4',
  ruleset: 'gen5',
  trainer: 'alder@1',
  location: 'unova-league@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-04-05', weekdays: [1] },
} satisfies ChallengeSource;
