import type { TrainerSource } from '../../src/registry/schemas.js';

/** Bea v1 (Gen 8): Stow-on-Side's fighting exhibition. Leads with Falinks. */
export default {
  id: 'bea',
  version: 1,
  name: 'Bea',
  sprite: 'bea',
  ruleset: 'gen8',
  team: 'bea.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'One clean hit is not a win. Keep your six standing.',
    outro: 'You took the bout. Strength was not the only thing in it.',
  },
} satisfies TrainerSource;
