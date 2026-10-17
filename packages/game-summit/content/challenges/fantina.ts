import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 4): Fantina, slot 4 of an 8-day gym circuit. */
export default {
  id: 'summit-fantina',
  version: 1,
  name: "Fantina's Step",
  blurb: 'A Gen 4 ghost exhibition against Fantina: each move is physical or special on its own.',
  series: 'throwback',
  tint: '#e6d8f0',
  ruleset: 'gen4',
  trainer: 'fantina@1',
  location: 'hearthome-gym@1',
  pool: 'gen4-sinnoh@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-06-14', days: 1, slot: 4, of: 8 },
} satisfies ChallengeSource;
