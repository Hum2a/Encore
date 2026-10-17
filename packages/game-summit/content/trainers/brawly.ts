import type { TrainerSource } from '../../src/registry/schemas.js';

/** Brawly v1 (Gen 3): Dewford's fighting exhibition. Leads with Machamp. */
export default {
  id: 'brawly',
  version: 1,
  name: 'Brawly',
  sprite: 'brawly',
  ruleset: 'gen3',
  team: 'brawly.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'No warm-up. The first punch is the lesson.',
    outro: 'You stayed standing. That is the match.',
  },
} satisfies TrainerSource;
