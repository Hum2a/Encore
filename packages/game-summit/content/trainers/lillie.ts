import type { TrainerSource } from '../../src/registry/schemas.js';

/** Lillie v1 (Gen 7): one Ultra exhibition at Iki Town. Leads with Lunala. */
export default {
  id: 'lillie',
  version: 1,
  name: 'Lillie',
  sprite: 'lillie',
  ruleset: 'gen7',
  team: 'lillie.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'This is my one battle. I stand here with Nebby, then I step back.',
    outro: 'You met the one stand. That was the whole of it.',
  },
} satisfies TrainerSource;
