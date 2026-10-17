import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Falkner, slot 0 of an 8-day gym circuit. */
export default {
  id: 'summit-falkner',
  version: 1,
  name: "Falkner's Sky",
  blurb: 'A Gen 2 flying exhibition against Falkner: split special stats, no abilities.',
  series: 'throwback',
  tint: '#d4e4f2',
  ruleset: 'gen2',
  trainer: 'falkner@1',
  location: 'violet-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 0, of: 8 },
} satisfies ChallengeSource;
