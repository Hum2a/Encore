import type { TrainerSource } from '../../src/registry/schemas.js';

/** Lorelei v1 (Gen 3, gauntlet): Ice beauty of the Elite Four. Leads with Lapras. */
export default {
  id: 'lorelei',
  version: 1,
  name: 'Lorelei',
  sprite: 'lorelei-gen3',
  ruleset: 'gen3',
  team: 'lorelei.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'My Ice Pokémon have frozen far stronger teams than yours.',
    outro: 'You have thawed my whole team. Go on, then.',
  },
} satisfies TrainerSource;
