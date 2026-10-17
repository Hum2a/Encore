import type { TrainerSource } from '../../src/registry/schemas.js';

/** Falkner v1 (Gen 2): Violet's flying exhibition. Leads with Pidgeot. */
export default {
  id: 'falkner',
  version: 1,
  name: 'Falkner',
  sprite: 'falkner',
  ruleset: 'gen2',
  team: 'falkner.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'The wind decides the first turn. Keep up with it.',
    outro: 'You stayed in the air longer than I did.',
  },
} satisfies TrainerSource;
