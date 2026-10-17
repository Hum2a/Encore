import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Morty, slot 3 of an 8-day gym circuit. */
export default {
  id: 'summit-morty',
  version: 1,
  name: "Morty's Veil",
  blurb: 'A Gen 2 ghost exhibition against Morty: split special stats, no abilities.',
  series: 'throwback',
  tint: '#e6d8f0',
  ruleset: 'gen2',
  trainer: 'morty@1',
  location: 'ecruteak-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 3, of: 8 },
} satisfies ChallengeSource;
