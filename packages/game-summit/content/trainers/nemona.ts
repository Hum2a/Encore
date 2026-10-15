import type { TrainerSource } from '../../src/registry/schemas.js';
export default {
  id: 'nemona',
  version: 1,
  name: 'Nemona',
  sprite: 'nemona-s',
  ruleset: 'gen9',
  team: 'nemona.txt',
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
