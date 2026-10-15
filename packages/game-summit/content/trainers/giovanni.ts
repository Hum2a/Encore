import type { TrainerSource } from '../../src/registry/schemas.js';

/** Giovanni v1 (Gen 1): the Viridian Gym leader. Leads with Persian; Ground-heavy. */
export default {
  id: 'giovanni',
  version: 1,
  name: 'Giovanni',
  sprite: 'giovanni-gen1',
  ruleset: 'gen1',
  team: 'giovanni.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.25 } },
  lines: {
    intro: 'This gym runs on the old rules. No abilities, no items, no excuses.',
    outro: 'Hmph. The old ways still test a trainer properly.',
  },
} satisfies TrainerSource;
