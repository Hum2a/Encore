import type { TrainerSource } from '../../src/registry/schemas.js';

/** Cilan v1 (Gen 5): Striaton's grass exhibition. Leads with Serperior. */
export default {
  id: 'cilan',
  version: 1,
  name: 'Cilan',
  sprite: 'cilan',
  ruleset: 'gen5',
  team: 'cilan.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Grass is the whole menu today. Cut through it or go hungry.',
    outro: 'A clean plate. Your six held together.',
  },
} satisfies TrainerSource;
