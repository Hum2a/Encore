import type { TrainerSource } from '../../src/registry/schemas.js';

/** Nessa v1 (Gen 8): Hulbury's water exhibition. Leads with Drednaw. */
export default {
  id: 'nessa',
  version: 1,
  name: 'Nessa',
  sprite: 'nessa',
  ruleset: 'gen8',
  team: 'nessa.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'The harbour does not wait. Show me a six that can swim.',
    outro: 'You held the current. The tide still comes back.',
  },
} satisfies TrainerSource;
