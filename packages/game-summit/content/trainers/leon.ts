import type { TrainerSource } from '../../src/registry/schemas.js';
export default {
  id: 'leon',
  version: 1,
  name: 'Leon',
  sprite: 'leon',
  ruleset: 'gen9',
  team: 'leon.txt',
  lead: {
    policy: 'fixed',
    slot: 0,
  },
  ai: {
    profile: 'heuristic',
    params: {
      mistake: 0.15,
    },
  },
  lines: {
    intro: 'A new team, a new chance. Show me how you battle!',
    outro: 'What a battle. There is always another way to learn.',
  },
} satisfies TrainerSource;
