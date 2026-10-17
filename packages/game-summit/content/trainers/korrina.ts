import type { TrainerSource } from '../../src/registry/schemas.js';

/** Korrina v1 (Gen 6): Shalour's fighting exhibition. Leads with Hawlucha. */
export default {
  id: 'korrina',
  version: 1,
  name: 'Korrina',
  sprite: 'korrina',
  ruleset: 'gen6',
  team: 'korrina.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'Hands up. I want a clean hit, then another.',
    outro: 'Your guard stayed up. That is enough.',
  },
} satisfies TrainerSource;
