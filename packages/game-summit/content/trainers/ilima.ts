import type { TrainerSource } from '../../src/registry/schemas.js';

/** Ilima v1 (Gen 7): a normal exhibition. Leads with Gumshoos. */
export default {
  id: 'ilima',
  version: 1,
  name: 'Ilima',
  sprite: 'ilima',
  ruleset: 'gen7',
  team: 'ilima.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Normal still has to hold a line. Show me a six that does.',
    outro: 'You kept the shape. You can go on.',
  },
} satisfies TrainerSource;
