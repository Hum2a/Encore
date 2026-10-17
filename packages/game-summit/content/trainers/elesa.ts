import type { TrainerSource } from '../../src/registry/schemas.js';

/** Elesa v1 (Gen 5): Nimbasa's electric exhibition. Leads with Emolga. */
export default {
  id: 'elesa',
  version: 1,
  name: 'Elesa',
  sprite: 'elesa',
  ruleset: 'gen5',
  team: 'elesa.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'Chin up, the lights are on. The first spark is the pose.',
    outro: 'You held the frame. That is a finish I will remember.',
  },
} satisfies TrainerSource;
