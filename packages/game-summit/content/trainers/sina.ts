import type { TrainerSource } from '../../src/registry/schemas.js';

/** Sina v1 (Gen 6): a short, bright postgame study. Leads with Vivillon. */
export default {
  id: 'sina',
  version: 1,
  name: 'Sina',
  sprite: 'sina',
  ruleset: 'gen6',
  team: 'sina.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Keep this one short and bright. I want to see your six.',
    outro: 'Logged, and brighter than I expected. Town is that way.',
  },
} satisfies TrainerSource;
