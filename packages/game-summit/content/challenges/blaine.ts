import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Blaine, every Sunday. */
export default {
  id: 'summit-blaine',
  version: 1,
  name: "Blaine's Heat",
  blurb: 'A Gen 1 fire exhibition against Blaine: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#f8e0d0',
  ruleset: 'gen1',
  trainer: 'blaine@1',
  location: 'cinnabar-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-01', weekdays: [0] },
} satisfies ChallengeSource;
