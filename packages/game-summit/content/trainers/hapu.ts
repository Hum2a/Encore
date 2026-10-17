import type { TrainerSource } from '../../src/registry/schemas.js';

/** Hapu v1 (Gen 7): a ground exhibition. Leads with Mudsdale. */
export default {
  id: 'hapu',
  version: 1,
  name: 'Hapu',
  sprite: 'hapu',
  ruleset: 'gen7',
  team: 'hapu.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'The canyon does not shrink. Cross it with a full six.',
    outro: 'You made the other side. The echo can stay.',
  },
} satisfies TrainerSource;
