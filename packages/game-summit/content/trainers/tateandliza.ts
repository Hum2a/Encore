import type { TrainerSource } from '../../src/registry/schemas.js';

/** Tate and Liza v1 (Gen 3): Mossdeep's psychic exhibition. Leads with Xatu. */
export default {
  id: 'tateandliza',
  version: 1,
  name: 'Tate and Liza',
  sprite: 'tateandliza',
  ruleset: 'gen3',
  team: 'tateandliza.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'Two minds, one six. Sleep first, then the hit you cannot see coming.',
    outro: 'You held one line against both of us.',
  },
} satisfies TrainerSource;
