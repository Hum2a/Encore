import type { TrainerSource } from '../../src/registry/schemas.js';

/** Flannery v1 (Gen 3): Lavaridge's fire exhibition. Leads with Arcanine. */
export default {
  id: 'flannery',
  version: 1,
  name: 'Flannery',
  sprite: 'flannery',
  ruleset: 'gen3',
  team: 'flannery.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'The heat is already on. Do not wait for a cool switch.',
    outro: 'You walked out of the kiln. I will remember that.',
  },
} satisfies TrainerSource;
