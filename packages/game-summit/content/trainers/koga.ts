import type { TrainerSource } from '../../src/registry/schemas.js';

/** Koga v1 (Gen 1): Fuchsia's poison exhibition. Leads with Gengar. */
export default {
  id: 'koga',
  version: 1,
  name: 'Koga',
  sprite: 'koga',
  ruleset: 'gen1',
  team: 'koga.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'A quiet team can still leave you with nothing to switch into.',
    outro: 'You kept your footing. I will remember that.',
  },
} satisfies TrainerSource;
