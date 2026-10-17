import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Chuck, slot 4 of an 8-day gym circuit. */
export default {
  id: 'summit-chuck',
  version: 1,
  name: "Chuck's Grip",
  blurb: 'A Gen 2 fighting exhibition against Chuck: split special stats, no abilities.',
  series: 'throwback',
  tint: '#f4d8c8',
  ruleset: 'gen2',
  trainer: 'chuck@1',
  location: 'cianwood-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 4, of: 8 },
} satisfies ChallengeSource;
