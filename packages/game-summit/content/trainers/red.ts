import type { TrainerSource } from '../../src/registry/schemas.js';

/** Red v1 (Appendix A.1). Lead is fixed: Pikachu. */
export default {
  id: 'red',
  version: 1,
  name: 'Red',
  sprite: 'red-gen3',
  ruleset: 'gen3',
  team: 'red.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'greedy' },
  lines: {
    intro: '...',
    outro: '...',
  },
} satisfies TrainerSource;
