import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Brycen, slot 8 of a 10-day gym circuit. */
export default {
  id: 'summit-brycen',
  version: 1,
  name: "Brycen's Edge",
  blurb:
    'A Gen 5 ice exhibition against Brycen: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#dceaf4',
  ruleset: 'gen5',
  trainer: 'brycen@1',
  location: 'icirrus-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 8, of: 10 },
} satisfies ChallengeSource;
