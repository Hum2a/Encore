import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Weekly twist (slot 1 of 5). */
export default {
  id: 'summit-little-cup',
  version: 1,
  name: 'Little Cup on Route 30',
  blurb:
    'Weekly twist: level 5 Pokémon that have not evolved yet, against a youngster who means it.',
  series: 'weekly-twist',
  tint: '#fff5c9',
  ruleset: 'gen3',
  trainer: 'joey@1',
  location: 'route-30@1',
  pool: 'gen3-little-cup@1',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 5,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 1, of: 5 },
} satisfies ChallengeSource;
