import type { TrainerSource } from '../../src/registry/schemas.js';

/** Juan v1 (Gen 3): Sootopolis's water exhibition. Leads with Milotic. */
export default {
  id: 'juan',
  version: 1,
  name: 'Juan',
  sprite: 'juan',
  ruleset: 'gen3',
  team: 'juan.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'The crater holds more than a pretty lake. Bring a current of your own.',
    outro: 'You crossed the water. The city is quieter for it.',
  },
} satisfies TrainerSource;
