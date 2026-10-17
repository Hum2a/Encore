import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Skyla, slot 7 of a 10-day gym circuit. */
export default {
  id: 'summit-skyla',
  version: 1,
  name: "Skyla's Runway",
  blurb:
    'A Gen 5 flying exhibition against Skyla: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#d6e8f6',
  ruleset: 'gen5',
  trainer: 'skyla@1',
  location: 'mistralton-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 7, of: 10 },
} satisfies ChallengeSource;
