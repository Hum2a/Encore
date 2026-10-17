import type { TrainerSource } from '../../src/registry/schemas.js';

/** Ramos v1 (Gen 6): Coumarine's grass exhibition. Leads with Gogoat. */
export default {
  id: 'ramos',
  version: 1,
  name: 'Ramos',
  sprite: 'ramos',
  ruleset: 'gen6',
  team: 'ramos.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Old wood, slow roots. Do not rush the garden.',
    outro: 'You found the gap in the canopy. Walk on.',
  },
} satisfies TrainerSource;
