import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Raihan, slot 9 of a 10-day gym circuit. */
export default {
  id: 'summit-raihan',
  version: 1,
  name: "Raihan's Vault",
  blurb: 'A Gen 8 Dragon exhibition against Raihan: Dynamax is not used.',
  series: 'throwback',
  tint: '#d6e4f4',
  ruleset: 'gen8',
  trainer: 'raihan@1',
  location: 'hammerlocke-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 9, of: 10 },
} satisfies ChallengeSource;
