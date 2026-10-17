import type { TrainerSource } from '../../src/registry/schemas.js';

/** Byron v1 (Gen 4): Canalave's steel exhibition. Leads with Metagross. */
export default {
  id: 'byron',
  version: 1,
  name: 'Byron',
  sprite: 'byron',
  ruleset: 'gen4',
  team: 'byron.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Steel holds the harbour. Bring something that can dent it.',
    outro: 'You dented the hull. I will weld it later.',
  },
} satisfies TrainerSource;
