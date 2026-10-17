import type { TrainerSource } from '../../src/registry/schemas.js';

/** Hau v1 (Gen 7): Iki Town rival exhibition. Leads with Crabominable. */
export default {
  id: 'hau',
  version: 1,
  name: 'Hau',
  sprite: 'hau',
  ruleset: 'gen7',
  team: 'hau.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'The shore is open. Bring a six that can run with all three lines.',
    outro: 'You kept the pace. Iki will still be loud tomorrow.',
  },
} satisfies TrainerSource;
