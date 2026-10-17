import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 5): Burgh, slot 4 of a 10-day gym circuit. */
export default {
  id: 'summit-burgh',
  version: 1,
  name: "Burgh's Canvas",
  blurb:
    'A Gen 5 bug exhibition against Burgh: abilities, items, and hidden abilities where the pool uses them.',
  series: 'throwback',
  tint: '#e4efc8',
  ruleset: 'gen5',
  trainer: 'burgh@1',
  location: 'castelia-gym@1',
  pool: 'gen5-unova@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-07-12', days: 1, slot: 4, of: 10 },
} satisfies ChallengeSource;
