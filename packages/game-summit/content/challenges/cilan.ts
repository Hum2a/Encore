import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Cilan, slot 0 of a 10-day gym circuit. */
export default {
  id: 'summit-cilan',
  version: 1,
  name: "Cilan's Menu",
  blurb:
    'A Gen 5 grass exhibition against Cilan: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#dcefd4',
  ruleset: 'gen5',
  trainer: 'cilan@1',
  location: 'striaton-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 0, of: 10 },
} satisfies ChallengeSource;
