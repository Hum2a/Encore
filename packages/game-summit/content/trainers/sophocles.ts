import type { TrainerSource } from '../../src/registry/schemas.js';

/** Sophocles v1 (Gen 7): an electric exhibition. Leads with Togedemaru. */
export default {
  id: 'sophocles',
  version: 1,
  name: 'Sophocles',
  sprite: 'sophocles',
  ruleset: 'gen7',
  team: 'sophocles.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'The dome is charged. Bring a six that can take a spark.',
    outro: 'You pulled the current down. The night is quiet.',
  },
} satisfies TrainerSource;
