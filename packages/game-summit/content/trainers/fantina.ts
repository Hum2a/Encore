import type { TrainerSource } from '../../src/registry/schemas.js';

/** Fantina v1 (Gen 4): Hearthome's ghost exhibition. Leads with Gengar. */
export default {
  id: 'fantina',
  version: 1,
  name: 'Fantina',
  sprite: 'fantina',
  ruleset: 'gen4',
  team: 'fantina.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.2 } },
  lines: {
    intro: 'One step behind the beat, then the hit you cannot see.',
    outro: 'You kept the rhythm. The hall is yours.',
  },
} satisfies TrainerSource;
