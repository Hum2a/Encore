import type { TrainerSource } from '../../src/registry/schemas.js';

/** Carmine v1 (Gen 9): Cabo Poco exhibition. Leads with Sinistcha. */
export default {
  id: 'carmine',
  version: 1,
  name: 'Carmine',
  sprite: 'carmine',
  ruleset: 'gen9',
  team: 'carmine.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'I take the first step. Keep up if you can.',
    outro: 'You did not flinch. I can respect that.',
  },
} satisfies TrainerSource;
