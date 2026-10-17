import type { TrainerSource } from '../../src/registry/schemas.js';

/** Katy v1 (Gen 9): Cortondo's bug exhibition. Leads with Spidops. */
export default {
  id: 'katy',
  version: 1,
  name: 'Katy',
  sprite: 'katy',
  ruleset: 'gen9',
  team: 'katy.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'Shells first. Bring a six that can crack them.',
    outro: 'The shell gave. You can head on.',
  },
} satisfies TrainerSource;
