import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Clair, slot 7 of an 8-day gym circuit. */
export default {
  id: 'summit-clair',
  version: 1,
  name: "Clair's Current",
  blurb: 'A Gen 2 dragon exhibition against Clair: split special stats, no abilities.',
  series: 'throwback',
  tint: '#d4e6f6',
  ruleset: 'gen2',
  trainer: 'clair@1',
  location: 'dragons-den@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 7, of: 8 },
} satisfies ChallengeSource;
