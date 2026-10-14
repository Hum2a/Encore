import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Weekly twist (slot 0 of 5): Inverse battle at Mt. Silver. */
export default {
  id: 'summit-inverse',
  version: 1,
  name: 'Inverse battle at Mt. Silver',
  blurb: 'Weekly twist: the type chart is upside down. Super effective becomes not very effective.',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [{ kind: 'inverse' }],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 0, of: 5 },
} satisfies ChallengeSource;
