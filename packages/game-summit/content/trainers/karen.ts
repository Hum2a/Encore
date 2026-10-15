import type { TrainerSource } from '../../src/registry/schemas.js';

export default {
  id: 'karen',
  version: 1,
  name: 'Karen',
  sprite: 'karen',
  ruleset: 'gen3',
  team: 'karen.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.1 } },
  lines: {
    intro: 'Bring your favourites. Let us see what they can do together.',
    outro: 'A good team is more than its strongest member.',
  },
} satisfies TrainerSource;
