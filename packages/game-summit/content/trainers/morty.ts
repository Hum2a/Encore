import type { TrainerSource } from '../../src/registry/schemas.js';

/** Morty v1 (Gen 2): Ecruteak's ghost exhibition. Leads with Gengar. */
export default {
  id: 'morty',
  version: 1,
  name: 'Morty',
  sprite: 'morty',
  ruleset: 'gen2',
  team: 'morty.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Sleep first, then the hit you cannot see coming.',
    outro: 'You kept your eyes open. Go on.',
  },
} satisfies TrainerSource;
