import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Allister, slot 4 of a 10-day gym circuit. */
export default {
  id: 'summit-allister',
  version: 1,
  name: "Allister's Veil",
  blurb: 'A Gen 8 Ghost exhibition against Allister: Dynamax is not used.',
  series: 'throwback',
  tint: '#e4d8f0',
  ruleset: 'gen8',
  trainer: 'allister@1',
  location: 'stow-on-side-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 4, of: 10 },
} satisfies ChallengeSource;
