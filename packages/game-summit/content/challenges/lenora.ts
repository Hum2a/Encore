import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Lenora, slot 3 of a 10-day gym circuit. */
export default {
  id: 'summit-lenora',
  version: 1,
  name: "Lenora's Archive",
  blurb:
    'A Gen 5 normal exhibition against Lenora: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#e8e2d6',
  ruleset: 'gen5',
  trainer: 'lenora@1',
  location: 'nacrene-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 3, of: 10 },
} satisfies ChallengeSource;
