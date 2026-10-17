import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Brock, every Monday. */
export default {
  id: 'summit-brock',
  version: 1,
  name: "Brock's Wall",
  blurb: 'A Gen 1 rock exhibition against Brock: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#e6e0d4',
  ruleset: 'gen1',
  trainer: 'brock@1',
  location: 'pewter-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-01', weekdays: [1] },
} satisfies ChallengeSource;
