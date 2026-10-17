import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Winona, slot 5 of an 8-day gym circuit. */
export default {
  id: 'summit-winona',
  version: 1,
  name: "Winona's Gale",
  blurb: 'A Gen 3 flying exhibition against Winona: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#d4e4f2',
  ruleset: 'gen3',
  trainer: 'winona@1',
  location: 'fortree-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 5, of: 8 },
} satisfies ChallengeSource;
