import type { TrainerSource } from '../../src/registry/schemas.js';

/** Agatha v1 (Gen 3, gauntlet): Ghost trainer of the Elite Four. Leads with Gengar. */
export default {
  id: 'agatha',
  version: 1,
  name: 'Agatha',
  sprite: 'agatha-gen3',
  ruleset: 'gen3',
  team: 'agatha.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Ghosts and poison. You will not leave here the way you came in.',
    outro: 'Fine. You have earned the next door.',
  },
} satisfies TrainerSource;
