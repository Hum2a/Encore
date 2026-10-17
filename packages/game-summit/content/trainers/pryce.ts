import type { TrainerSource } from '../../src/registry/schemas.js';

/** Pryce v1 (Gen 2): Mahogany's ice exhibition. Leads with Piloswine. */
export default {
  id: 'pryce',
  version: 1,
  name: 'Pryce',
  sprite: 'pryce',
  ruleset: 'gen2',
  team: 'pryce.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Ice and ground together leave very little room to switch.',
    outro: 'You thawed the floor. Age is not an excuse.',
  },
} satisfies TrainerSource;
