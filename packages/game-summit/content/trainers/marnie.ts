import type { TrainerSource } from '../../src/registry/schemas.js';

/** Marnie v1 (Gen 8): Postwick's dark exhibition. Leads with Morpeko. */
export default {
  id: 'marnie',
  version: 1,
  name: 'Marnie',
  sprite: 'marnie',
  ruleset: 'gen8',
  team: 'marnie.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Crowd or no crowd, your six still has to last the song.',
    outro: 'You stayed on beat. I will write the next one louder.',
  },
} satisfies TrainerSource;
