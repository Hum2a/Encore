import type { TrainerSource } from '../../src/registry/schemas.js';

/** Viola v1 (Gen 6): Santalune's bug exhibition. Leads with Vivillon. */
export default {
  id: 'viola',
  version: 1,
  name: 'Viola',
  sprite: 'viola',
  ruleset: 'gen6',
  team: 'viola.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'Patterns first. A six that only hits hard will miss the shape.',
    outro: 'The pattern held. You can leave the meadow.',
  },
} satisfies TrainerSource;
