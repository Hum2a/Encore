import type { TrainerSource } from '../../src/registry/schemas.js';

/** Tulip v1 (Gen 9): Alfornada's psychic exhibition. Leads with Espathra. */
export default {
  id: 'tulip',
  version: 1,
  name: 'Tulip',
  sprite: 'tulip',
  ruleset: 'gen9',
  team: 'tulip.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'Psychic on the stage. Bring a six that can keep its shape.',
    outro: 'The reading is done. You saw it through.',
  },
} satisfies TrainerSource;
