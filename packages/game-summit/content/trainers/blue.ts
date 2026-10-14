import type { TrainerSource } from '../../src/registry/schemas.js';

/** Blue v1: Red's rival. Leads with Pidgeot. */
export default {
  id: 'blue',
  version: 1,
  name: 'Blue',
  sprite: 'blue-gen3',
  ruleset: 'gen3',
  team: 'blue.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0 } },
  lines: {
    intro: 'Smell ya later? Not this time. I want a real battle.',
    outro: 'Fine, you earned that one. Next time it is mine.',
  },
} satisfies TrainerSource;
