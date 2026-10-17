import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Wattson, slot 2 of an 8-day gym circuit. */
export default {
  id: 'summit-wattson',
  version: 1,
  name: "Wattson's Current",
  blurb: 'A Gen 3 electric exhibition against Wattson: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#f6efc4',
  ruleset: 'gen3',
  trainer: 'wattson@1',
  location: 'mauville-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 2, of: 8 },
} satisfies ChallengeSource;
