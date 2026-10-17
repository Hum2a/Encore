import type { TrainerSource } from '../../src/registry/schemas.js';

/** N v1 (Gen 5): a formula six at Nuvema. Leads with Kyurem. */
export default {
  id: 'n',
  version: 1,
  name: 'N',
  sprite: 'n',
  ruleset: 'gen5',
  team: 'n.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'These six chose a formula. See if your side answers it.',
    outro: 'The formula bent. Your team found the gap.',
  },
} satisfies TrainerSource;
