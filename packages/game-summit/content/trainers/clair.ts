import type { TrainerSource } from '../../src/registry/schemas.js';

/** Clair v1 (Gen 2): Blackthorn's dragon exhibition. Leads with Dragonite. */
export default {
  id: 'clair',
  version: 1,
  name: 'Clair',
  sprite: 'clair',
  ruleset: 'gen2',
  team: 'clair.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'Dragons here do not wait for a perfect matchup.',
    outro: 'You earned the pass. Do not waste it.',
  },
} satisfies TrainerSource;
