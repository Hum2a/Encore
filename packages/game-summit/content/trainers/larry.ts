import type { TrainerSource } from '../../src/registry/schemas.js';

/** Larry v1 (Gen 9): Medali's normal exhibition. Leads with Dudunsparce. */
export default {
  id: 'larry',
  version: 1,
  name: 'Larry',
  sprite: 'larry',
  ruleset: 'gen9',
  team: 'larry.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Normal work. Bring a six and we will get through it.',
    outro: 'Shift over. You earned the rest of the day.',
  },
} satisfies TrainerSource;
