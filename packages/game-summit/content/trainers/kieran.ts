import type { TrainerSource } from '../../src/registry/schemas.js';

/** Kieran v1 (Gen 9): Cabo Poco exhibition. Leads with Kingambit. */
export default {
  id: 'kieran',
  version: 1,
  name: 'Kieran',
  sprite: 'kieran',
  ruleset: 'gen9',
  team: 'kieran.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'I came to be the strongest. Your six can try to say otherwise.',
    outro: 'I still have further to climb. So do you.',
  },
} satisfies TrainerSource;
