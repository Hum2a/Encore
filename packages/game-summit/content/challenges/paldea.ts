import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 9): Paldea League. Every fully evolved Paldea Pokémon is in
 * the pool, including the Paldean Tauros breeds and Bloodmoon Ursaluna.
 * Thursdays from the cut-over.
 */
export default {
  id: 'summit-paldea',
  version: 1,
  name: 'Paldea League',
  blurb: 'Gen 9 rules against Geeta: every fully evolved Paldea Pokémon can appear.',
  series: 'throwback',
  tint: '#f3e6cf',
  ruleset: 'gen9',
  trainer: 'geeta-paldea@1',
  location: 'mesagoza@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-08-05', weekdays: [4] },
} satisfies ChallengeSource;
