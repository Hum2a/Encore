import type { TrainerSource } from '../../src/registry/schemas.js';

/** Alder v1 (Gen 5): Unova Champion. Leads with Volcarona, which has clear weaknesses. */
export default {
  id: 'alder',
  version: 1,
  name: 'Alder',
  sprite: 'alder',
  ruleset: 'gen5',
  team: 'alder.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.15 } },
  lines: {
    intro: 'Unova fully evolved, under Gen 5 rules. Show me a battle with some heart.',
    outro: 'You have the heart of a champion. Well fought.',
  },
} satisfies TrainerSource;
