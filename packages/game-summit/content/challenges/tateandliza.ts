import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 3): Tate and Liza, slot 6 of an 8-day gym circuit. */
export default {
  id: 'summit-tateandliza',
  version: 1,
  name: 'Twin Calm',
  blurb:
    'A Gen 3 psychic exhibition against Tate and Liza: abilities, items, and split special stats.',
  series: 'throwback',
  tint: '#e6d8f0',
  ruleset: 'gen3',
  trainer: 'tateandliza@1',
  location: 'mossdeep-gym@1',
  pool: 'gen3-expanded@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-05-17', days: 1, slot: 6, of: 8 },
} satisfies ChallengeSource;
