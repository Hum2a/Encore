import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Drayden, slot 9 of a 10-day gym circuit. */
export default {
  id: 'summit-drayden',
  version: 1,
  name: "Drayden's Column",
  blurb:
    'A Gen 5 dragon exhibition against Drayden: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#ddd6ea',
  ruleset: 'gen5',
  trainer: 'drayden@1',
  location: 'opelucid-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 9, of: 10 },
} satisfies ChallengeSource;
