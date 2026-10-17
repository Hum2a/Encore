import type { ChallengeSource } from '../../src/registry/schemas.js';

/** World Tour. The pool now has every pseudo-legendary. */
export default {
  id: 'summit-kukui',
  version: 5,
  name: 'Island exhibition',
  blurb:
    'Face Professor Kukui with a roster spanning all nine generations. Gen 9 singles, with Encore exhibition teams.',
  series: 'event',
  tint: '#dcece7',
  ruleset: 'gen9',
  trainer: 'kukui@1',
  location: 'alola-league@1',
  pool: 'gen9-world-tour@5',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2027-03-01' },
} satisfies ChallengeSource;
