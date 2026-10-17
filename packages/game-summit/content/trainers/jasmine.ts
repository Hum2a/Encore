import type { TrainerSource } from '../../src/registry/schemas.js';

/** Jasmine v1 (Gen 2): Olivine's steel exhibition. Leads with Steelix. */
export default {
  id: 'jasmine',
  version: 1,
  name: 'Jasmine',
  sprite: 'jasmine',
  ruleset: 'gen2',
  team: 'jasmine.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Steel holds. Bring something that can dent it.',
    outro: 'You found the seam. Well struck.',
  },
} satisfies TrainerSource;
