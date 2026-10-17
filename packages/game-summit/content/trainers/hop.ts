import type { TrainerSource } from '../../src/registry/schemas.js';

/** Hop v1 (Gen 8): Postwick's wool exhibition. Leads with Dubwool. */
export default {
  id: 'hop',
  version: 1,
  name: 'Hop',
  sprite: 'hop',
  ruleset: 'gen8',
  team: 'hop.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'The field is soft. Bring a six and we will learn it together.',
    outro: 'You kept your footing. I will catch up on the next hill.',
  },
} satisfies TrainerSource;
