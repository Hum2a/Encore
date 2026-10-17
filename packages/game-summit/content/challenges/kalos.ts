import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 6): Kalos League. Every fully evolved Kalos Pokémon is in
 * the pool. Sundays from the cut-over.
 */
export default {
  id: 'summit-kalos',
  version: 1,
  name: 'Kalos League',
  blurb: 'Gen 6 rules against Diantha: every fully evolved Kalos Pokémon can appear.',
  series: 'throwback',
  tint: '#d9e4f2',
  ruleset: 'gen6',
  trainer: 'diantha-kalos@1',
  location: 'kalos-league@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-05-02', weekdays: [0] },
} satisfies ChallengeSource;
