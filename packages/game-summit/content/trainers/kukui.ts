import type { TrainerSource } from '../../src/registry/schemas.js';
export default {
  id: 'kukui',
  version: 1,
  name: 'Professor Kukui',
  sprite: 'kukui',
  ruleset: 'gen9',
  team: 'kukui.txt',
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
