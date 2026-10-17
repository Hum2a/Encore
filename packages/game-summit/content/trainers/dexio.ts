import type { TrainerSource } from '../../src/registry/schemas.js';

/** Dexio v1 (Gen 6): a short postgame study. Leads with Greninja. */
export default {
  id: 'dexio',
  version: 1,
  name: 'Dexio',
  sprite: 'dexio',
  ruleset: 'gen6',
  team: 'dexio.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.18 } },
  lines: {
    intro: 'A short study. Six of yours against six of mine.',
    outro: 'The record is clean. We can close the file.',
  },
} satisfies TrainerSource;
