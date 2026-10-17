import type { TrainerSource } from '../../src/registry/schemas.js';

/** Clemont v1 (Gen 6): Lumiose's electric exhibition. Leads with Heliolisk. */
export default {
  id: 'clemont',
  version: 1,
  name: 'Clemont',
  sprite: 'clemont',
  ruleset: 'gen6',
  team: 'clemont.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'The floor is live. Step in only if you can take the current.',
    outro: 'You cut the circuit. I will reset it after you go.',
  },
} satisfies TrainerSource;
