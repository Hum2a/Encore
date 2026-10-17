import type { TrainerSource } from '../../src/registry/schemas.js';

/** Cress v1 (Gen 5): Striaton's water exhibition. Leads with Jellicent. */
export default {
  id: 'cress',
  version: 1,
  name: 'Cress',
  sprite: 'cress',
  ruleset: 'gen5',
  team: 'cress.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Quiet water, fast under the surface. Do not treat it as calm.',
    outro: 'You stayed with the current. That will do.',
  },
} satisfies TrainerSource;
