import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Bugsy, slot 1 of an 8-day gym circuit. */
export default {
  id: 'summit-bugsy',
  version: 1,
  name: "Bugsy's Swarm",
  blurb: 'A Gen 2 bug exhibition against Bugsy: split special stats, no abilities.',
  series: 'throwback',
  tint: '#dcecc8',
  ruleset: 'gen2',
  trainer: 'bugsy@1',
  location: 'azalea-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 1, of: 8 },
} satisfies ChallengeSource;
