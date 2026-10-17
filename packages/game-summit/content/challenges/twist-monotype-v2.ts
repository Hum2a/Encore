import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same twist slot as v1. `from` keeps the 35-day phase so archive weeks stay on v1. */
export default {
  id: 'summit-monotype',
  version: 2,
  name: "Red's Water Week",
  blurb: 'Weekly twist: six Water types against Red.',
  series: 'weekly-twist',
  tint: '#d6ecfb',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@2',
  teamStrategy: { kind: 'themed', n: 6, theme: { kind: 'type', type: 'Water' } },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-01-11', days: 7, slot: 2, of: 5 },
} satisfies ChallengeSource;
