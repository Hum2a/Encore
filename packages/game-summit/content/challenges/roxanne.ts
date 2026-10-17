import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Roxanne, slot 0 of an 8-day gym circuit. */
export default {
  id: 'summit-roxanne',
  version: 1,
  name: "Roxanne's Quarry",
  blurb: 'A Gen 3 rock exhibition against Roxanne: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#e6e0d4',
  ruleset: 'gen3',
  trainer: 'roxanne@1',
  location: 'rustboro-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 0, of: 8 },
} satisfies ChallengeSource;
