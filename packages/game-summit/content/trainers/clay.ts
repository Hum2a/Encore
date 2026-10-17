import type { TrainerSource } from '../../src/registry/schemas.js';

/** Clay v1 (Gen 5): Driftveil's ground exhibition. Leads with Excadrill. */
export default {
  id: 'clay',
  version: 1,
  name: 'Clay',
  sprite: 'clay',
  ruleset: 'gen5',
  team: 'clay.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.21 } },
  lines: {
    intro: 'Loose ground, heavy hitters. Set your feet before you swing.',
    outro: 'You did not sink. The pit is yours to leave.',
  },
} satisfies TrainerSource;
