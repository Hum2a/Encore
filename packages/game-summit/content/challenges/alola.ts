import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 7): Alola League. Every fully evolved Alola Pokémon is in
 * the pool, including the Alolan regional forms. Tuesdays from the cut-over.
 */
export default {
  id: 'summit-alola',
  version: 1,
  name: 'Alola League',
  blurb: 'Gen 7 rules against Professor Kukui: every fully evolved Alola Pokémon can appear.',
  series: 'throwback',
  tint: '#cfe8f2',
  ruleset: 'gen7',
  trainer: 'kukui-alola@1',
  location: 'alola-league@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-06-01', weekdays: [2] },
} satisfies ChallengeSource;
