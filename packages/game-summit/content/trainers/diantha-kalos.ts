import type { TrainerSource } from '../../src/registry/schemas.js';

/** Diantha on Gen 6 rules. Leads with Greninja, which has several weaknesses. */
export default {
  id: 'diantha-kalos',
  version: 1,
  name: 'Diantha',
  sprite: 'diantha',
  ruleset: 'gen6',
  team: 'diantha-kalos.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.15 } },
  lines: {
    intro: 'Kalos fully evolved, under Gen 6 rules. Fairy is a type now. Show me your reading.',
    outro: 'A beautiful battle. I will remember how you moved.',
  },
} satisfies TrainerSource;
