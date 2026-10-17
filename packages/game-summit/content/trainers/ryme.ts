import type { TrainerSource } from '../../src/registry/schemas.js';

/** Ryme v1 (Gen 9): Montenevera's ghost exhibition. Leads with Houndstone. */
export default {
  id: 'ryme',
  version: 1,
  name: 'Ryme',
  sprite: 'ryme',
  ruleset: 'gen9',
  team: 'ryme.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Ghosts in the hall. Bring a six that can stand the quiet.',
    outro: 'The echo faded. You held the last note.',
  },
} satisfies TrainerSource;
