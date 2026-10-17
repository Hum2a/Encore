import type { TrainerSource } from '../../src/registry/schemas.js';

/** Norman v1 (Gen 3): Petalburg's normal exhibition. Leads with Snorlax. */
export default {
  id: 'norman',
  version: 1,
  name: 'Norman',
  sprite: 'norman',
  ruleset: 'gen3',
  team: 'norman.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'A plain hit is still a hit. Answer the weight or fold.',
    outro: 'You carried the weight. I respect that.',
  },
} satisfies TrainerSource;
