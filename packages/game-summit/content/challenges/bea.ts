import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Bea, slot 3 of a 10-day gym circuit. */
export default {
  id: 'summit-bea',
  version: 1,
  name: "Bea's Bout",
  blurb: 'A Gen 8 Fighting exhibition against Bea: Dynamax is not used.',
  series: 'throwback',
  tint: '#f6d4d0',
  ruleset: 'gen8',
  trainer: 'bea@1',
  location: 'stow-on-side-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 3, of: 10 },
} satisfies ChallengeSource;
