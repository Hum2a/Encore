import type { TrainerSource } from '../../src/registry/schemas.js';

/** Roxanne v1 (Gen 3): Rustboro's rock exhibition. Leads with Aerodactyl. */
export default {
  id: 'roxanne',
  version: 1,
  name: 'Roxanne',
  sprite: 'roxanne',
  ruleset: 'gen3',
  team: 'roxanne.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Rustboro starts with stone. Show me a six that can chip it.',
    outro: 'The quarry gave way. You earned the next road.',
  },
} satisfies TrainerSource;
