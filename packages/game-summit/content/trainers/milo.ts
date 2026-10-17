import type { TrainerSource } from '../../src/registry/schemas.js';

/** Milo v1 (Gen 8): Turffield's grass exhibition. Leads with Eldegoss. */
export default {
  id: 'milo',
  version: 1,
  name: 'Milo',
  sprite: 'milo',
  ruleset: 'gen8',
  team: 'milo.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'The pitch is open. Bring a six that can grow with it.',
    outro: 'You cut through the grass. The field will grow back.',
  },
} satisfies TrainerSource;
