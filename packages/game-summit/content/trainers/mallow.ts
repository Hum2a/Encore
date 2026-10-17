import type { TrainerSource } from '../../src/registry/schemas.js';

/** Mallow v1 (Gen 7): a grass exhibition. Leads with Lurantis. */
export default {
  id: 'mallow',
  version: 1,
  name: 'Mallow',
  sprite: 'mallow',
  ruleset: 'gen7',
  team: 'mallow.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'Lush growth hides a slow six. Cut a way through.',
    outro: 'You opened a path. The leaves will fill it later.',
  },
} satisfies TrainerSource;
