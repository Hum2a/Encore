import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 1): Kanto Classic pool expansion. Same Giovanni weekly slot;
 * archive dates keep @1 via schedule resolution.
 */
export default {
  id: 'summit-kanto',
  version: 2,
  name: 'Kanto Classic',
  blurb: 'Gen 1 rules against Giovanni: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#e4efd8',
  ruleset: 'gen1',
  trainer: 'giovanni@1',
  location: 'viridian-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2026-12-15', weekdays: [4] },
} satisfies ChallengeSource;
