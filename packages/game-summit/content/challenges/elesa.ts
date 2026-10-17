import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Elesa, slot 5 of a 10-day gym circuit. */
export default {
  id: 'summit-elesa',
  version: 1,
  name: "Elesa's Spotlight",
  blurb:
    'A Gen 5 electric exhibition against Elesa: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#f8efc0',
  ruleset: 'gen5',
  trainer: 'elesa@1',
  location: 'nimbasa-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 5, of: 10 },
} satisfies ChallengeSource;
