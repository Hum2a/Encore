import type { TrainerSource } from '../../src/registry/schemas.js';

/** Cynthia v1 (Gen 4): the Sinnoh Champion. Leads with Garchomp (Spiritomb has no weakness in Gen 4, so it cannot be a fair lead). */
export default {
  id: 'cynthia',
  version: 1,
  name: 'Cynthia',
  sprite: 'cynthia-gen4',
  ruleset: 'gen4',
  team: 'cynthia.txt',
  lead: { policy: 'fixed', slot: 5 },
  ai: { profile: 'heuristic', params: { mistake: 0.15 } },
  lines: {
    intro: 'Every move now has its own physical or special nature. Let us see you read them.',
    outro: 'A wonderful battle. I could feel how much your team trusts you.',
  },
} satisfies TrainerSource;
