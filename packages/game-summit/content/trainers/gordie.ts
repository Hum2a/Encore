import type { TrainerSource } from '../../src/registry/schemas.js';

/** Gordie v1 (Gen 8): Circhester's rock exhibition. Leads with Stonjourner. */
export default {
  id: 'gordie',
  version: 1,
  name: 'Gordie',
  sprite: 'gordie',
  ruleset: 'gen8',
  team: 'gordie.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.27 } },
  lines: {
    intro: 'Stone first. Bring a six that can stand a hit.',
    outro: 'The wall gave. You can take the next path.',
  },
} satisfies TrainerSource;
