import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 1): Kanto Classic. RBY mechanics through the simulator's
 * gen1 ruleset: no abilities or items, one Special stat, Gen 1 crits and
 * freezes. Every Thursday.
 */
export default {
  id: 'summit-kanto',
  version: 1,
  name: 'Kanto Classic',
  blurb: 'Gen 1 rules against Giovanni: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#e4efd8',
  ruleset: 'gen1',
  trainer: 'giovanni@1',
  location: 'viridian-gym@1',
  pool: 'gen1-kanto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2026-11-05', weekdays: [4] },
} satisfies ChallengeSource;
