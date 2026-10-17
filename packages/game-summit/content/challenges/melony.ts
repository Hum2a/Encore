import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Melony, slot 7 of a 10-day gym circuit. */
export default {
  id: 'summit-melony',
  version: 1,
  name: "Melony's Rink",
  blurb: 'A Gen 8 Ice exhibition against Melony: Dynamax is not used.',
  series: 'throwback',
  tint: '#d8eef6',
  ruleset: 'gen8',
  trainer: 'melony@1',
  location: 'circhester-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 7, of: 10 },
} satisfies ChallengeSource;
