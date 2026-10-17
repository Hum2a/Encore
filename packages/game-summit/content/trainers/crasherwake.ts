import type { TrainerSource } from '../../src/registry/schemas.js';

/** Crasher Wake v1 (Gen 4): Pastoria's water exhibition. Leads with Swampert. */
export default {
  id: 'crasherwake',
  version: 1,
  name: 'Crasher Wake',
  sprite: 'crasherwake',
  ruleset: 'gen4',
  team: 'crasherwake.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'The marsh does not care how loud you are. Bring a current.',
    outro: 'You stayed afloat. The mask stays on.',
  },
} satisfies TrainerSource;
