import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Cress, slot 2 of a 10-day gym circuit. Shares Striaton Gym. */
export default {
  id: 'summit-cress',
  version: 1,
  name: "Cress's Tide",
  blurb:
    'A Gen 5 water exhibition against Cress: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#d4e6f6',
  ruleset: 'gen5',
  trainer: 'cress@1',
  location: 'striaton-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 2, of: 10 },
} satisfies ChallengeSource;
