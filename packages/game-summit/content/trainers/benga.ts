import type { TrainerSource } from '../../src/registry/schemas.js';

/** Benga v1 (Gen 5): a short postgame spar at Nuvema. Leads with Carracosta. */
export default {
  id: 'benga',
  version: 1,
  name: 'Benga',
  sprite: 'benga',
  ruleset: 'gen5',
  team: 'benga.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Postgame rules: short, sharp, and I still brought six.',
    outro: 'You cleared the spar. The trail stays open.',
  },
} satisfies TrainerSource;
