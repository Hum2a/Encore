import type { TrainerSource } from '../../src/registry/schemas.js';

/** Winona v1 (Gen 3): Fortree's flying exhibition. Leads with Skarmory. */
export default {
  id: 'winona',
  version: 1,
  name: 'Winona',
  sprite: 'winona',
  ruleset: 'gen3',
  team: 'winona.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Above the canopy, speed is the whole argument.',
    outro: 'You matched the wind. The trees can rest.',
  },
} satisfies TrainerSource;
