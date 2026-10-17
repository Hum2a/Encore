import type { TrainerSource } from '../../src/registry/schemas.js';

/** Geeta on Gen 9 rules. Leads with Meowscarada, which has several weaknesses. */
export default {
  id: 'geeta-paldea',
  version: 1,
  name: 'Geeta',
  sprite: 'geeta',
  ruleset: 'gen9',
  team: 'geeta-paldea.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.15 } },
  lines: {
    intro: 'Paldea fully evolved, under Gen 9 rules. Show me your treasure.',
    outro: 'A treasure of a battle. I will remember this.',
  },
} satisfies TrainerSource;
