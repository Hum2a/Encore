import type { TrainerSource } from '../../src/registry/schemas.js';

/** Olivia v1 (Gen 7): a rock exhibition. Leads with Lycanroc. */
export default {
  id: 'olivia',
  version: 1,
  name: 'Olivia',
  sprite: 'olivia',
  ruleset: 'gen7',
  team: 'olivia.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.21 } },
  lines: {
    intro: 'These stones do not step aside. Your six has to.',
    outro: 'The wall cracked. Leave the dust here.',
  },
} satisfies TrainerSource;
