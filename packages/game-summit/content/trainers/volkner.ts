import type { TrainerSource } from '../../src/registry/schemas.js';

/** Volkner v1 (Gen 4): Sunyshore's electric exhibition. Leads with Zapdos. */
export default {
  id: 'volkner',
  version: 1,
  name: 'Volkner',
  sprite: 'volkner',
  ruleset: 'gen4',
  team: 'volkner.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'The lighthouse is live. Bring something that can take a shock.',
    outro: 'You grounded the line. I was hoping someone would.',
  },
} satisfies TrainerSource;
