import type { TrainerSource } from '../../src/registry/schemas.js';

/** Gladion v1 (Gen 7): Iki Town rival exhibition. Leads with Silvally. */
export default {
  id: 'gladion',
  version: 1,
  name: 'Gladion',
  sprite: 'gladion',
  ruleset: 'gen7',
  team: 'gladion.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'Plain Normal, specs locked. Find a six that answers the voice.',
    outro: 'The mask held its shape. So did you.',
  },
} satisfies TrainerSource;
