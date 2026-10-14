import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Draft daily: twelve offered, the player keeps six, then Red at Mt. Silver. */
export default {
  id: 'summit-draft',
  version: 1,
  name: 'Draft at Mt. Silver',
  blurb: 'Daily draft: twelve Pokémon on offer, keep six, then climb to Red.',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'draft', offer: 12, pick: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2026-11-01' },
} satisfies ChallengeSource;
