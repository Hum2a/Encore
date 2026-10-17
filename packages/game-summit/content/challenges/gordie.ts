import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Gordie, slot 6 of a 10-day gym circuit. */
export default {
  id: 'summit-gordie',
  version: 1,
  name: "Gordie's Quarry",
  blurb: 'A Gen 8 Rock exhibition against Gordie: Dynamax is not used.',
  series: 'throwback',
  tint: '#e8e0d2',
  ruleset: 'gen8',
  trainer: 'gordie@1',
  location: 'circhester-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 6, of: 10 },
} satisfies ChallengeSource;
