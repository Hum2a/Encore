import type { TrainerSource } from '../../src/registry/schemas.js';

/** Piers v1 (Gen 8): Spikemuth's dark exhibition. Leads with Obstagoon. */
export default {
  id: 'piers',
  version: 1,
  name: 'Piers',
  sprite: 'piers',
  ruleset: 'gen8',
  team: 'piers.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.19 } },
  lines: {
    intro: 'No spotlight here. Just your six and the noise.',
    outro: 'You held the alley. The song can wait.',
  },
} satisfies TrainerSource;
