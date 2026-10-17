import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Brawly, slot 1 of an 8-day gym circuit. */
export default {
  id: 'summit-brawly',
  version: 1,
  name: "Brawly's Ring",
  blurb: 'A Gen 3 fighting exhibition against Brawly: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#f4d8c8',
  ruleset: 'gen3',
  trainer: 'brawly@1',
  location: 'dewford-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 1, of: 8 },
} satisfies ChallengeSource;
