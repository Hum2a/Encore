import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Misty, every Tuesday. */
export default {
  id: 'summit-misty',
  version: 1,
  name: "Misty's Tide",
  blurb: 'A Gen 1 water exhibition against Misty: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#d4eaf4',
  ruleset: 'gen1',
  trainer: 'misty@1',
  location: 'cerulean-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-01', weekdays: [2] },
} satisfies ChallengeSource;
