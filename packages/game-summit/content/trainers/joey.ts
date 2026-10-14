import type { TrainerSource } from '../../src/registry/schemas.js';

/** Joey v1: a Little Cup youngster with a level 5 team. */
export default {
  id: 'joey',
  version: 1,
  name: 'Youngster Joey',
  sprite: 'youngster-gen3',
  ruleset: 'gen3',
  team: 'joey.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'My little team is in the top percentage of little teams!',
    outro: 'Little, but not easy. Good battle!',
  },
} satisfies TrainerSource;
