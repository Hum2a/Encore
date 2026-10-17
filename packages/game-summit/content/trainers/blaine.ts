import type { TrainerSource } from '../../src/registry/schemas.js';

/** Blaine v1 (Gen 1): Cinnabar's fire exhibition. Leads with Magmar. */
export default {
  id: 'blaine',
  version: 1,
  name: 'Blaine',
  sprite: 'blaine',
  ruleset: 'gen1',
  team: 'blaine.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'Fire is simple until the recharge turn. Plan for it.',
    outro: 'The heat broke before you did. Take the win.',
  },
} satisfies TrainerSource;
