import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Gardenia, slot 1 of an 8-day gym circuit. */
export default {
  id: 'summit-gardenia',
  version: 1,
  name: "Gardenia's Bloom",
  blurb: 'A Gen 4 grass exhibition against Gardenia: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#dcefd4',
  ruleset: 'gen4',
  trainer: 'gardenia@1',
  location: 'eterna-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 1, of: 8 },
} satisfies ChallengeSource;
