import type { TrainerSource } from '../../src/registry/schemas.js';

/** Wattson v1 (Gen 3): Mauville's electric exhibition. Leads with Jolteon. */
export default {
  id: 'wattson',
  version: 1,
  name: 'Wattson',
  sprite: 'wattson',
  ruleset: 'gen3',
  team: 'wattson.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.22 } },
  lines: {
    intro: 'The floor is live. Bring something that can take a shock.',
    outro: 'You grounded the circuit. Well played.',
  },
} satisfies TrainerSource;
