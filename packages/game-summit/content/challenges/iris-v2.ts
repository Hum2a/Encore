import type { ChallengeSource } from '../../src/registry/schemas.js';
export default {
  id: 'summit-iris',
  version: 2,
  name: 'Dragons and friends',
  blurb:
    'Face Iris with a roster spanning all nine generations. Gen 9 singles, with Encore exhibition teams.',
  series: 'trainer-of-the-week',
  tint: '#dcece7',
  ruleset: 'gen9',
  trainer: 'iris@1',
  location: 'unova-league@1',
  pool: 'gen9-world-tour@2',
  teamStrategy: {
    kind: 'role-balanced',
    n: 6,
  },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: {
    kind: 'daily',
    from: '2026-12-15',
  },
} satisfies ChallengeSource;
