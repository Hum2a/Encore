import type { TrainerSource } from '../../src/registry/schemas.js';

/** Misty v1 (Gen 1): Cerulean's water exhibition. Leads with Blastoise. */
export default {
  id: 'misty',
  version: 1,
  name: 'Misty',
  sprite: 'misty',
  ruleset: 'gen1',
  team: 'misty.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'The water here does not forgive a slow team.',
    outro: 'You swam through every wave I sent.',
  },
} satisfies TrainerSource;
