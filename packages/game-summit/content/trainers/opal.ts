import type { TrainerSource } from '../../src/registry/schemas.js';

/** Opal v1 (Gen 8): Ballonlea's fairy exhibition. Leads with Alcremie. */
export default {
  id: 'opal',
  version: 1,
  name: 'Opal',
  sprite: 'opal',
  ruleset: 'gen8',
  team: 'opal.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Pretty is not the same as finished. Show me a six with polish.',
    outro: 'You had the gleam. Do not let it go dull.',
  },
} satisfies TrainerSource;
