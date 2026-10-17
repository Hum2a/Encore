import type { TrainerSource } from '../../src/registry/schemas.js';

/** Gardenia v1 (Gen 4): Eterna's grass exhibition. Leads with Roserade. */
export default {
  id: 'gardenia',
  version: 1,
  name: 'Gardenia',
  sprite: 'gardenia',
  ruleset: 'gen4',
  team: 'gardenia.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'The forest grows over a slow team. Keep moving.',
    outro: 'You cut a path. The trees will close it later.',
  },
} satisfies TrainerSource;
