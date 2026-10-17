import type { TrainerSource } from '../../src/registry/schemas.js';

/** Lt. Surge v1 (Gen 1): Vermilion's electric exhibition. Leads with Jolteon. */
export default {
  id: 'ltsurge',
  version: 1,
  name: 'Lt. Surge',
  sprite: 'ltsurge',
  ruleset: 'gen1',
  team: 'ltsurge.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Power is speed and a well-timed bolt. Show me yours.',
    outro: 'You outran the current. That is rarer than it looks.',
  },
} satisfies TrainerSource;
