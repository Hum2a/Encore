import type { TrainerSource } from '../../src/registry/schemas.js';

/** Serena v1 (Gen 6): the Kalos heroine's road exhibition. Leads with Delphox. */
export default {
  id: 'serena',
  version: 1,
  name: 'Serena',
  sprite: 'serena',
  ruleset: 'gen6',
  team: 'serena.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'I trained this six on the road. Show me the six you trust.',
    outro: 'You kept the shape of the fight. The road is still open.',
  },
} satisfies TrainerSource;
