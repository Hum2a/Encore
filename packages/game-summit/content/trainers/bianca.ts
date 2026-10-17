import type { TrainerSource } from '../../src/registry/schemas.js';

/** Bianca v1 (Gen 5): a bright six at Nuvema. Leads with Sawsbuck. */
export default {
  id: 'bianca',
  version: 1,
  name: 'Bianca',
  sprite: 'bianca',
  ruleset: 'gen5',
  team: 'bianca.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'I packed a bright six. Try them with me before the path forks.',
    outro: 'That was fun. I will write down what worked.',
  },
} satisfies TrainerSource;
