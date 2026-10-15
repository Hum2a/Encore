import type { TrainerSource } from '../../src/registry/schemas.js';

/** Bruno v1 (Gen 3, gauntlet): Fighting master of the Elite Four. Leads with Machamp. */
export default {
  id: 'bruno',
  version: 1,
  name: 'Bruno',
  sprite: 'bruno-gen3',
  ruleset: 'gen3',
  team: 'bruno.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'We will grind you down with power alone. Hoo hah!',
    outro: 'My training was not enough. You may pass.',
  },
} satisfies TrainerSource;
