import type { TrainerSource } from '../../src/registry/schemas.js';

/** Brassius v1 (Gen 9): Artazon's grass exhibition. Leads with Arboliva. */
export default {
  id: 'brassius',
  version: 1,
  name: 'Brassius',
  sprite: 'brassius',
  ruleset: 'gen9',
  team: 'brassius.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Green holds the floor. Show me a six that can cut through it.',
    outro: 'The canvas is yours. I will start another.',
  },
} satisfies TrainerSource;
