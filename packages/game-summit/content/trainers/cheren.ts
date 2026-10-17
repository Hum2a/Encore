import type { TrainerSource } from '../../src/registry/schemas.js';

/** Cheren v1 (Gen 5): a textbook six at Nuvema. Leads with Bisharp. */
export default {
  id: 'cheren',
  version: 1,
  name: 'Cheren',
  sprite: 'cheren',
  ruleset: 'gen5',
  team: 'cheren.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'I logged the matchups. Show me a six that still holds.',
    outro: 'The notes were incomplete. Yours were better.',
  },
} satisfies TrainerSource;
