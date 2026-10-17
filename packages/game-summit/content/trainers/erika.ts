import type { TrainerSource } from '../../src/registry/schemas.js';

/** Erika v1 (Gen 1): Celadon's grass exhibition. Leads with Venusaur. */
export default {
  id: 'erika',
  version: 1,
  name: 'Erika',
  sprite: 'erika',
  ruleset: 'gen1',
  team: 'erika.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'Patience and a little sleep will test your whole six.',
    outro: 'You woke the field and still won. Well fought.',
  },
} satisfies TrainerSource;
