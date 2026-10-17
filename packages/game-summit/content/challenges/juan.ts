import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Juan, slot 7 of an 8-day gym circuit. */
export default {
  id: 'summit-juan',
  version: 1,
  name: "Juan's Depth",
  blurb: 'A Gen 3 water exhibition against Juan: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#d4eaf4',
  ruleset: 'gen3',
  trainer: 'juan@1',
  location: 'sootopolis@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 7, of: 8 },
} satisfies ChallengeSource;
