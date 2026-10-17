import type { TrainerSource } from '../../src/registry/schemas.js';

/** Hugh v1 (Gen 5): a hard-hitting six at Nuvema. Leads with Terrakion. */
export default {
  id: 'hugh',
  version: 1,
  name: 'Hugh',
  sprite: 'hugh',
  ruleset: 'gen5',
  team: 'hugh.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'No warm-up. Hit hard and keep your six in the fight.',
    outro: 'You did not fold. I will train until I catch that.',
  },
} satisfies TrainerSource;
