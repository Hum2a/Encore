import type { TrainerSource } from '../../src/registry/schemas.js';

/** Avery v1 (Gen 8): Isle of Armor psychic exhibition at Postwick. Leads with Articuno-Galar. */
export default {
  id: 'avery',
  version: 1,
  name: 'Avery',
  sprite: 'avery',
  ruleset: 'gen8',
  team: 'avery.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'A quiet meadow is still a classroom. I will mark every slip.',
    outro: 'You passed the first paper. The next one is longer.',
  },
} satisfies TrainerSource;
