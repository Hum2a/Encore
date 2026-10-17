import type { TrainerSource } from '../../src/registry/schemas.js';

/** Chuck v1 (Gen 2): Cianwood's fighting exhibition. Leads with Machamp. */
export default {
  id: 'chuck',
  version: 1,
  name: 'Chuck',
  sprite: 'chuck',
  ruleset: 'gen2',
  team: 'chuck.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'We settle this with hits that do not need a setup turn.',
    outro: 'You pushed back harder than the waves outside.',
  },
} satisfies TrainerSource;
