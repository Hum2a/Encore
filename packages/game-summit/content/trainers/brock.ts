import type { TrainerSource } from '../../src/registry/schemas.js';

/** Brock v1 (Gen 1): Pewter's rock exhibition. Leads with Golem. */
export default {
  id: 'brock',
  version: 1,
  name: 'Brock',
  sprite: 'brock',
  ruleset: 'gen1',
  team: 'brock.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Stone holds. Let us see if your six can crack it.',
    outro: 'You broke through. The rock was not enough today.',
  },
} satisfies TrainerSource;
