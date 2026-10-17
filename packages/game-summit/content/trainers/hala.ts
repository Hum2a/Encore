import type { TrainerSource } from '../../src/registry/schemas.js';

/** Hala v1 (Gen 7): Melemele fighting exhibition. Leads with Crabominable. */
export default {
  id: 'hala',
  version: 1,
  name: 'Hala',
  sprite: 'hala',
  ruleset: 'gen7',
  team: 'hala.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'The ring is open. Bring a six that can take a hit.',
    outro: 'You stayed up. Melemele can live with that.',
  },
} satisfies TrainerSource;
