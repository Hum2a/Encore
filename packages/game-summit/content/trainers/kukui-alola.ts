import type { TrainerSource } from '../../src/registry/schemas.js';

/** Professor Kukui on Gen 7 rules. Leads with Incineroar, which has several weaknesses. */
export default {
  id: 'kukui-alola',
  version: 1,
  name: 'Professor Kukui',
  sprite: 'kukui',
  ruleset: 'gen7',
  team: 'kukui-alola.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.15 } },
  lines: {
    intro: 'Alola fully evolved, under Gen 7 rules. Show me what you have learned.',
    outro: 'What a battle. There is always another way to learn.',
  },
} satisfies TrainerSource;
