import type { TrainerSource } from '../../src/registry/schemas.js';

/** Olympia v1 (Gen 6): Anistar's psychic exhibition. Leads with Meowstic. */
export default {
  id: 'olympia',
  version: 1,
  name: 'Olympia',
  sprite: 'olympia',
  ruleset: 'gen6',
  team: 'olympia.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'I already saw the turn you think is a surprise.',
    outro: 'The clock moved with you. I did not expect that.',
  },
} satisfies TrainerSource;
