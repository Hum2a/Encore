import type { TrainerSource } from '../../src/registry/schemas.js';

/** Klara v1 (Gen 8): Isle of Armor poison exhibition at Postwick. Leads with Slowbro-Galar. */
export default {
  id: 'klara',
  version: 1,
  name: 'Klara',
  sprite: 'klara',
  ruleset: 'gen8',
  team: 'klara.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'I brought the isle drills to this meadow. Keep your six awake.',
    outro: 'You stayed standing. The next dose will be meaner.',
  },
} satisfies TrainerSource;
