import type { TrainerSource } from '../../src/registry/schemas.js';

/** Grant v1 (Gen 6): Cyllage's rock exhibition. Leads with Tyrantrum. */
export default {
  id: 'grant',
  version: 1,
  name: 'Grant',
  sprite: 'grant',
  ruleset: 'gen6',
  team: 'grant.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'The cliff does not move. Bring something that can crack it.',
    outro: 'You split the face. The path up is open.',
  },
} satisfies TrainerSource;
