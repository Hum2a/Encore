import type { TrainerSource } from '../../src/registry/schemas.js';

/** Wulfric v1 (Gen 6): Snowbelle's ice exhibition. Leads with Aurorus. */
export default {
  id: 'wulfric',
  version: 1,
  name: 'Wulfric',
  sprite: 'wulfric',
  ruleset: 'gen6',
  team: 'wulfric.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.19 } },
  lines: {
    intro: 'The peak keeps what it freezes. Bring a way through.',
    outro: 'You walked out of the snow. The road down is clear.',
  },
} satisfies TrainerSource;
