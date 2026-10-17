import type { TrainerSource } from '../../src/registry/schemas.js';

/** Shauna v1 (Gen 6): Vaniville's main friend exhibition. Leads with Furfrou. */
export default {
  id: 'shauna',
  version: 1,
  name: 'Shauna',
  sprite: 'shauna',
  ruleset: 'gen6',
  team: 'shauna.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.24 } },
  lines: {
    intro: 'Friends first. Bring a six that can keep the pace with mine.',
    outro: 'That was the whole point. Come back when you want another round.',
  },
} satisfies TrainerSource;
