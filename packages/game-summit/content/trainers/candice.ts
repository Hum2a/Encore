import type { TrainerSource } from '../../src/registry/schemas.js';

/** Candice v1 (Gen 4): Snowpoint's ice exhibition. Leads with Mamoswine. */
export default {
  id: 'candice',
  version: 1,
  name: 'Candice',
  sprite: 'candice',
  ruleset: 'gen4',
  team: 'candice.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'The snow hides the second hit. Do not stand in it.',
    outro: 'You walked out of the drift. Warm up on the way down.',
  },
} satisfies TrainerSource;
