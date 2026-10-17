import type { TrainerSource } from '../../src/registry/schemas.js';

/** Acerola v1 (Gen 7): a ghost exhibition. Leads with Mimikyu. */
export default {
  id: 'acerola',
  version: 1,
  name: 'Acerola',
  sprite: 'acerola',
  ruleset: 'gen7',
  team: 'acerola.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'The shop looks shut. It is not. Keep your six close.',
    outro: 'You found the exit. The fog can keep the aisles.',
  },
} satisfies TrainerSource;
