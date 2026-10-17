import type { TrainerSource } from '../../src/registry/schemas.js';

/** Penny v1 (Gen 9): Cabo Poco exhibition. Leads with Gholdengo. */
export default {
  id: 'penny',
  version: 1,
  name: 'Penny',
  sprite: 'penny',
  ruleset: 'gen9',
  team: 'penny.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'I mapped this fight before you arrived. Surprise me.',
    outro: 'The board did not go as I wrote it. Well played.',
  },
} satisfies TrainerSource;
