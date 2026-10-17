import type { TrainerSource } from '../../src/registry/schemas.js';

/** Kofu v1 (Gen 9): Cascarrafa's water exhibition. Leads with Quaquaval. */
export default {
  id: 'kofu',
  version: 1,
  name: 'Kofu',
  sprite: 'kofu',
  ruleset: 'gen9',
  team: 'kofu.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'Water on the floor. Bring a six that can stay upright.',
    outro: 'The current turned. You kept your footing.',
  },
} satisfies TrainerSource;
