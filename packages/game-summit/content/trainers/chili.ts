import type { TrainerSource } from '../../src/registry/schemas.js';

/** Chili v1 (Gen 5): Striaton's fire exhibition. Leads with Heatmor. */
export default {
  id: 'chili',
  version: 1,
  name: 'Chili',
  sprite: 'chili',
  ruleset: 'gen5',
  team: 'chili.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'Spice first. I want a six that can stand the sear.',
    outro: 'Well cooked. The next counter is open.',
  },
} satisfies TrainerSource;
