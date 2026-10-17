import type { TrainerSource } from '../../src/registry/schemas.js';

/** Lenora v1 (Gen 5): Nacrene's normal exhibition. Leads with Watchog. */
export default {
  id: 'lenora',
  version: 1,
  name: 'Lenora',
  sprite: 'lenora',
  ruleset: 'gen5',
  team: 'lenora.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'I keep a record of every battle. Give me a page worth filing.',
    outro: 'Filed and done. The museum doors are open.',
  },
} satisfies TrainerSource;
