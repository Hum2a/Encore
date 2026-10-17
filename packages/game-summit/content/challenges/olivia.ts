import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 7): Olivia, slot 5 of an 11-day trial circuit. */
export default {
  id: 'summit-olivia',
  version: 1,
  name: "Olivia's Ruin",
  blurb: 'A Gen 7 rock exhibition against Olivia: Z-moves are not used.',
  series: 'throwback',
  tint: '#e6e0d4',
  ruleset: 'gen7',
  trainer: 'olivia@1',
  location: 'ruins-trial@1',
  pool: 'gen7-alola@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-09-06', days: 1, slot: 5, of: 11 },
} satisfies ChallengeSource;
