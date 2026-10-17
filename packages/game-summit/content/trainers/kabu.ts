import type { TrainerSource } from '../../src/registry/schemas.js';

/** Kabu v1 (Gen 8): Motostoke's fire exhibition. Leads with Cinderace. */
export default {
  id: 'kabu',
  version: 1,
  name: 'Kabu',
  sprite: 'kabu',
  ruleset: 'gen8',
  team: 'kabu.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'Keep the pace. A slow six burns out in this gym.',
    outro: 'You stayed with the heat. That is the whole test.',
  },
} satisfies TrainerSource;
