import type { TrainerSource } from '../../src/registry/schemas.js';

/** Bede v1 (Gen 8): Postwick's fairy exhibition. Leads with Rapidash-Galar. */
export default {
  id: 'bede',
  version: 1,
  name: 'Bede',
  sprite: 'bede',
  ruleset: 'gen8',
  team: 'bede.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'This meadow can still host a polished six. I expect yours to keep up.',
    outro: 'Your finish was cleaner. I will revise the lineup.',
  },
} satisfies TrainerSource;
