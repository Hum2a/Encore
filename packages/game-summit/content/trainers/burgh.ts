import type { TrainerSource } from '../../src/registry/schemas.js';

/** Burgh v1 (Gen 5): Castelia's bug exhibition. Leads with Leavanny. */
export default {
  id: 'burgh',
  version: 1,
  name: 'Burgh',
  sprite: 'burgh',
  ruleset: 'gen5',
  team: 'burgh.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'The swarm paints in layers. Find the stroke that breaks it.',
    outro: 'A sharp eye. The gallery can rest.',
  },
} satisfies TrainerSource;
