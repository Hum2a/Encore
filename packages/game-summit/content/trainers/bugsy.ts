import type { TrainerSource } from '../../src/registry/schemas.js';

/** Bugsy v1 (Gen 2): Azalea's bug exhibition. Leads with Scizor. */
export default {
  id: 'bugsy',
  version: 1,
  name: 'Bugsy',
  sprite: 'bugsy',
  ruleset: 'gen2',
  team: 'bugsy.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.28 } },
  lines: {
    intro: 'Small does not mean fragile. Steel and horns will show you.',
    outro: 'You cracked the shell. That took more than power.',
  },
} satisfies TrainerSource;
