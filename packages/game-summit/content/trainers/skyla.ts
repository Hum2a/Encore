import type { TrainerSource } from '../../src/registry/schemas.js';

/** Skyla v1 (Gen 5): Mistralton's flying exhibition. Leads with Unfezant. */
export default {
  id: 'skyla',
  version: 1,
  name: 'Skyla',
  sprite: 'skyla',
  ruleset: 'gen5',
  team: 'skyla.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.25 } },
  lines: {
    intro: 'Short runway, tall sky. Be in the air on the first turn.',
    outro: 'Smooth landing. The tower clears you.',
  },
} satisfies TrainerSource;
