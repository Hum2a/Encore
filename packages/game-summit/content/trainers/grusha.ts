import type { TrainerSource } from '../../src/registry/schemas.js';

/** Grusha v1 (Gen 9): Glaseado's ice exhibition. Leads with Cetitan. */
export default {
  id: 'grusha',
  version: 1,
  name: 'Grusha',
  sprite: 'grusha',
  ruleset: 'gen9',
  team: 'grusha.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.25 } },
  lines: {
    intro: 'Ice on the peak. Bring a six that can keep its footing.',
    outro: 'The slope gave way. You can head down.',
  },
} satisfies TrainerSource;
