import type { TrainerSource } from '../../src/registry/schemas.js';

/** Wallace v1: elegant water specialist. Leads with Milotic. */
export default {
  id: 'wallace',
  version: 1,
  name: 'Wallace',
  sprite: 'wallace',
  ruleset: 'gen3',
  team: 'wallace.txt',
  lead: { policy: 'fixed', slot: 0 },
  ai: { profile: 'heuristic', params: { mistake: 0.3 } },
  lines: {
    intro: 'A battle should be beautiful as well as strong. Let us make this one both.',
    outro: 'Graceful and fierce. I will remember this one.',
  },
} satisfies TrainerSource;
