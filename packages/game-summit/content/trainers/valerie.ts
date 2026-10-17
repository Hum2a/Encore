import type { TrainerSource } from '../../src/registry/schemas.js';

/** Valerie v1 (Gen 6): Laverre's fairy exhibition. Leads with Sylveon. */
export default {
  id: 'valerie',
  version: 1,
  name: 'Valerie',
  sprite: 'valerie',
  ruleset: 'gen6',
  team: 'valerie.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Soft light, hard hit. Do not trust the fog.',
    outro: 'You kept your feet in the mist. The door is open.',
  },
} satisfies TrainerSource;
