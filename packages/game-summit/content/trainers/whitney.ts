import type { TrainerSource } from '../../src/registry/schemas.js';

/** Whitney v1 (Gen 2): Goldenrod's normal exhibition. Leads with Miltank. */
export default {
  id: 'whitney',
  version: 1,
  name: 'Whitney',
  sprite: 'whitney',
  ruleset: 'gen2',
  team: 'whitney.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'Normal hits still roll over a team that cannot answer them.',
    outro: 'You did not flinch. I will remember that.',
  },
} satisfies TrainerSource;
