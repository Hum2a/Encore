import type { TrainerSource } from '../../src/registry/schemas.js';

/** Brycen v1 (Gen 5): Icirrus's ice exhibition. Leads with Beartic. */
export default {
  id: 'brycen',
  version: 1,
  name: 'Brycen',
  sprite: 'brycen',
  ruleset: 'gen5',
  team: 'brycen.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.19 } },
  lines: {
    intro: 'The rink looks flat until it is not. Mind the edge.',
    outro: 'You kept your line. The ice can melt.',
  },
} satisfies TrainerSource;
