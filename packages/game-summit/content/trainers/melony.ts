import type { TrainerSource } from '../../src/registry/schemas.js';

/** Melony v1 (Gen 8): Circhester's ice exhibition. Leads with Frosmoth. */
export default {
  id: 'melony',
  version: 1,
  name: 'Melony',
  sprite: 'melony',
  ruleset: 'gen8',
  team: 'melony.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.23 } },
  lines: {
    intro: 'The ice is thin if you rush. Set your six and glide.',
    outro: 'You kept your footing. The rink stays cold.',
  },
} satisfies TrainerSource;
