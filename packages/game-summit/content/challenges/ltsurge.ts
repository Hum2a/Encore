import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Lt. Surge, every Wednesday. */
export default {
  id: 'summit-ltsurge',
  version: 1,
  name: "Surge's Grid",
  blurb: 'A Gen 1 electric exhibition against Lt. Surge: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#f6efc4',
  ruleset: 'gen1',
  trainer: 'ltsurge@1',
  location: 'vermilion-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-01', weekdays: [3] },
} satisfies ChallengeSource;
