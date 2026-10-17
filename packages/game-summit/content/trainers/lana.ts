import type { TrainerSource } from '../../src/registry/schemas.js';

/** Lana v1 (Gen 7): a water exhibition. Leads with Wishiwashi. */
export default {
  id: 'lana',
  version: 1,
  name: 'Lana',
  sprite: 'lana',
  ruleset: 'gen7',
  team: 'lana.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'The brook runs deep. Bring a six that can swim it.',
    outro: 'You came up. The water will close over the gap.',
  },
} satisfies TrainerSource;
