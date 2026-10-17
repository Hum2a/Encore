import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 8): Milo, slot 0 of a 10-day gym circuit. */
export default {
  id: 'summit-milo',
  version: 1,
  name: "Milo's Pitch",
  blurb: 'A Gen 8 Grass exhibition against Milo: Dynamax is not used.',
  series: 'throwback',
  tint: '#d7efd4',
  ruleset: 'gen8',
  trainer: 'milo@1',
  location: 'turffield-gym@1',
  pool: 'gen8-galar@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-10-04', days: 1, slot: 0, of: 10 },
} satisfies ChallengeSource;
