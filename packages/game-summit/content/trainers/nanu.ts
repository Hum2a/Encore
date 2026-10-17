import type { TrainerSource } from '../../src/registry/schemas.js';

/** Nanu v1 (Gen 7): a dark exhibition. Leads with Muk-Alola. */
export default {
  id: 'nanu',
  version: 1,
  name: 'Nanu',
  sprite: 'nanu',
  ruleset: 'gen7',
  team: 'nanu.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.19 } },
  lines: {
    intro: 'Nobody here is cheering. Send the six in anyway.',
    outro: 'That will do. I am done talking.',
  },
} satisfies TrainerSource;
