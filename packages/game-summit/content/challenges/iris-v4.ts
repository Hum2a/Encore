import type { ChallengeSource } from '../../src/registry/schemas.js';

/** World Tour. The pool now has a final starter from every generation. */
export default {
  id: 'summit-iris',
  version: 4,
  name: 'Dragons and friends',
  blurb:
    'Face Iris with a roster spanning all nine generations. Gen 9 singles, with Encore exhibition teams.',
  series: 'trainer-of-the-week',
  tint: '#dcece7',
  ruleset: 'gen9',
  trainer: 'iris@1',
  location: 'unova-league@1',
  pool: 'gen9-world-tour@4',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2027-02-01' },
} satisfies ChallengeSource;
