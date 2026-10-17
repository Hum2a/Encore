import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Piers, slot 8 of a 10-day gym circuit. */
export default {
  id: 'summit-piers',
  version: 1,
  name: "Piers's Alley",
  blurb: 'A Gen 8 Dark exhibition against Piers: Dynamax is not used.',
  series: 'throwback',
  tint: '#dcd6ea',
  ruleset: 'gen8',
  trainer: 'piers@1',
  location: 'spikemuth-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 8, of: 10 },
} satisfies ChallengeSource;
