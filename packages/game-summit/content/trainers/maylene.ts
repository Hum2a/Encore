import type { TrainerSource } from '../../src/registry/schemas.js';

/** Maylene v1 (Gen 4): Veilstone's fighting exhibition. Leads with Lucario. */
export default {
  id: 'maylene',
  version: 1,
  name: 'Maylene',
  sprite: 'maylene',
  ruleset: 'gen4',
  team: 'maylene.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'Form first, then the hit. I will not wait for you to set up.',
    outro: 'Your form held. That is the win.',
  },
} satisfies TrainerSource;
