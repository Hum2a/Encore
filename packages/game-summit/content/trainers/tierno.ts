import type { TrainerSource } from '../../src/registry/schemas.js';

/** Tierno v1 (Gen 6): a friend battle built on rhythm. Leads with Hawlucha. */
export default {
  id: 'tierno',
  version: 1,
  name: 'Tierno',
  sprite: 'tierno',
  ruleset: 'gen6',
  team: 'tierno.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Find the beat, then bring a six that can move with it.',
    outro: 'You stayed on time. I can dance to that.',
  },
} satisfies TrainerSource;
