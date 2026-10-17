import type { TrainerSource } from '../../src/registry/schemas.js';

/** Allister v1 (Gen 8): Stow-on-Side's ghost exhibition. Leads with Polteageist. */
export default {
  id: 'allister',
  version: 1,
  name: 'Allister',
  sprite: 'allister',
  ruleset: 'gen8',
  team: 'allister.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'The lights are low. Send a six that can see in the dark.',
    outro: 'You found the way through. The murals stay quiet.',
  },
} satisfies TrainerSource;
