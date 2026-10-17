import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Jasmine, slot 5 of an 8-day gym circuit. */
export default {
  id: 'summit-jasmine',
  version: 1,
  name: "Jasmine's Alloy",
  blurb: 'A Gen 2 steel exhibition against Jasmine: split special stats, no abilities.',
  series: 'throwback',
  tint: '#e0e6ea',
  ruleset: 'gen2',
  trainer: 'jasmine@1',
  location: 'olivine-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 5, of: 8 },
} satisfies ChallengeSource;
