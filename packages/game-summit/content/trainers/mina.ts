import type { TrainerSource } from '../../src/registry/schemas.js';

/** Mina v1 (Gen 7): a fairy exhibition. Leads with Ribombee. */
export default {
  id: 'mina',
  version: 1,
  name: 'Mina',
  sprite: 'mina',
  ruleset: 'gen7',
  team: 'mina.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'A light hand still has to hit. Show me the six.',
    outro: 'The colour stayed. You can take the next boat.',
  },
} satisfies TrainerSource;
