import type { TrainerSource } from '../../src/registry/schemas.js';

/** Roark v1 (Gen 4): Oreburgh's rock exhibition. Leads with Aerodactyl. */
export default {
  id: 'roark',
  version: 1,
  name: 'Roark',
  sprite: 'roark',
  ruleset: 'gen4',
  team: 'roark.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Ore first. Show me a six that can chip the wall.',
    outro: 'The seam gave way. You can head deeper.',
  },
} satisfies TrainerSource;
