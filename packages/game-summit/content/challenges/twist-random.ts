import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Weekly twist (slot 3 of 5): Random rematch at Mt. Silver. */
export default {
  id: 'summit-random',
  version: 1,
  name: 'Random rematch at Mt. Silver',
  blurb: 'Weekly twist: Red leaves his usual team at home and brings six random Pokémon too.',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [{ kind: 'randomFoe' }],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 3, of: 5 },
} satisfies ChallengeSource;
