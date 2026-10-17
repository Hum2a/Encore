import type { TrainerSource } from '../../src/registry/schemas.js';

/** Sabrina v3 (Gen 1): Saffron's psychic exhibition. Leads with Slowbro. */
export default {
  id: 'sabrina',
  version: 3,
  name: 'Sabrina',
  sprite: 'sabrina',
  ruleset: 'gen1',
  team: 'sabrina.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'Special power decides more than muscle under these rules.',
    outro: 'Your mind was the sharper one today.',
  },
} satisfies TrainerSource;
