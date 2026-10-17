import type { TrainerSource } from '../../src/registry/schemas.js';

/** Leon on Gen 8 rules. Leads with Dragapult, which has several weaknesses. */
export default {
  id: 'leon-galar',
  version: 1,
  name: 'Leon',
  sprite: 'leon',
  ruleset: 'gen8',
  team: 'leon-galar.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.15 } },
  lines: {
    intro: 'Galar fully evolved, under Gen 8 rules. Show me a champion battle.',
    outro: 'You have the heart of a champion. Well fought.',
  },
} satisfies TrainerSource;
