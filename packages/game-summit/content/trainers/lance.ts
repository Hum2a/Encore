import type { TrainerSource } from '../../src/registry/schemas.js';

/** Lance v1: the dragon master. Leads with Dragonite and plays with the competent AI. */
export default {
  id: 'lance',
  version: 1,
  name: 'Lance',
  sprite: 'lance-gen3',
  ruleset: 'gen3',
  team: 'lance.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Dragons are proud and hard to raise. Show me you can stand against them.',
    outro: 'That was a battle worth flying here for.',
  },
} satisfies TrainerSource;
