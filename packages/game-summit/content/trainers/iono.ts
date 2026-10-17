import type { TrainerSource } from '../../src/registry/schemas.js';

/** Iono v1 (Gen 9): Levincia's electric exhibition. Leads with Pawmot. */
export default {
  id: 'iono',
  version: 1,
  name: 'Iono',
  sprite: 'iono',
  ruleset: 'gen9',
  team: 'iono.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'The lights are up. Bring something that can take a jolt.',
    outro: 'You cut the feed. That was a clean finish.',
  },
} satisfies TrainerSource;
