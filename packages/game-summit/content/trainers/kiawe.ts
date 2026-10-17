import type { TrainerSource } from '../../src/registry/schemas.js';

/** Kiawe v1 (Gen 7): a fire exhibition. Leads with Turtonator. */
export default {
  id: 'kiawe',
  version: 1,
  name: 'Kiawe',
  sprite: 'kiawe',
  ruleset: 'gen7',
  team: 'kiawe.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'The volcano is already hot. Do not wait for it to cool.',
    outro: 'You walked through. The rock can rest a minute.',
  },
} satisfies TrainerSource;
