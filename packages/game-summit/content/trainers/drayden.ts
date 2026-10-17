import type { TrainerSource } from '../../src/registry/schemas.js';

/** Drayden v1 (Gen 5): Opelucid's dragon exhibition. Leads with Hydreigon. */
export default {
  id: 'drayden',
  version: 1,
  name: 'Drayden',
  sprite: 'drayden',
  ruleset: 'gen5',
  team: 'drayden.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'Columns, claws, and an old standard. Meet it with your full six.',
    outro: 'The hall approves. Walk out standing.',
  },
} satisfies TrainerSource;
