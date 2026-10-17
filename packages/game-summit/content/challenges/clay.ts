import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Clay, slot 6 of a 10-day gym circuit. */
export default {
  id: 'summit-clay',
  version: 1,
  name: "Clay's Shift",
  blurb:
    'A Gen 5 ground exhibition against Clay: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#ead8c4',
  ruleset: 'gen5',
  trainer: 'clay@1',
  location: 'driftveil-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 6, of: 10 },
} satisfies ChallengeSource;
