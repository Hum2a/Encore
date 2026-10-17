import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Flannery, slot 3 of an 8-day gym circuit. */
export default {
  id: 'summit-flannery',
  version: 1,
  name: "Flannery's Kiln",
  blurb: 'A Gen 3 fire exhibition against Flannery: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#f8e0d0',
  ruleset: 'gen3',
  trainer: 'flannery@1',
  location: 'lavaridge-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 3, of: 8 },
} satisfies ChallengeSource;
