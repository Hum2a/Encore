import type { TrainerSource } from '../../src/registry/schemas.js';

/** Trevor v1 (Gen 6): a friend battle of field notes. Leads with Aurorus. */
export default {
  id: 'trevor',
  version: 1,
  name: 'Trevor',
  sprite: 'trevor',
  ruleset: 'gen6',
  team: 'trevor.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.26 } },
  lines: {
    intro: 'I logged every species in this six. Add yours to the page.',
    outro: 'Noted. Your six belongs in the book too.',
  },
} satisfies TrainerSource;
