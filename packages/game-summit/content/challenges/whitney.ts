import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Whitney, slot 2 of an 8-day gym circuit. */
export default {
  id: 'summit-whitney',
  version: 1,
  name: "Whitney's Charge",
  blurb: 'A Gen 2 normal exhibition against Whitney: split special stats, no abilities.',
  series: 'throwback',
  tint: '#f6ecc4',
  ruleset: 'gen2',
  trainer: 'whitney@1',
  location: 'goldenrod-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 2, of: 8 },
} satisfies ChallengeSource;
