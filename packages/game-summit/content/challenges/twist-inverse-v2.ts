import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same twist slot as v1. `from` keeps the 35-day phase so archive weeks stay on v1. */
export default {
  id: 'summit-inverse',
  version: 2,
  name: "Red's Inverse",
  blurb: 'Weekly twist: the type chart is upside down. Super effective becomes not very effective.',
  series: 'weekly-twist',
  tint: '#e6f6dd',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@2',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [{ kind: 'inverse' }],
  schedule: { kind: 'rotation', from: '2027-01-11', days: 7, slot: 0, of: 5 },
} satisfies ChallengeSource;
