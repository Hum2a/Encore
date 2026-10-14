import type { TrainerSource } from '../../src/registry/schemas.js';

/** Steven v1: a wall of steel. Leads with Skarmory to lay Spikes. */
export default {
  id: 'steven',
  version: 1,
  name: 'Steven',
  sprite: 'steven',
  ruleset: 'gen3',
  team: 'steven.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0 } },
  lines: {
    intro: 'Rare stones and strong partners take patience to find. Let me see yours.',
    outro: 'You battle like someone who studies every stone.',
  },
} satisfies TrainerSource;
