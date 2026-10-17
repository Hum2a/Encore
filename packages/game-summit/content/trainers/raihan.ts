import type { TrainerSource } from '../../src/registry/schemas.js';

/** Raihan v1 (Gen 8): Hammerlocke's dragon exhibition. Leads with Dragapult. */
export default {
  id: 'raihan',
  version: 1,
  name: 'Raihan',
  sprite: 'raihan',
  ruleset: 'gen8',
  team: 'raihan.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'Sand in the hall. Bring a six that can see through it.',
    outro: 'You weathered the storm. The vault is still standing.',
  },
} satisfies TrainerSource;
