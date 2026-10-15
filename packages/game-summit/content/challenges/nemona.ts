import type { ChallengeSource } from '../../src/registry/schemas.js';
export default {
  id: 'summit-nemona',
  version: 1,
  name: 'One more battle',
  blurb:
    'Face Nemona with a roster spanning all nine generations. Gen 9 singles, with Encore exhibition teams.',
  series: 'classic',
  tint: '#dcece7',
  ruleset: 'gen9',
  trainer: 'nemona@1',
  location: 'mesagoza@1',
  pool: 'gen9-world-tour@1',
  teamStrategy: {
    kind: 'role-balanced',
    n: 6,
  },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: {
    kind: 'daily',
    from: '2026-11-16',
  },
} satisfies ChallengeSource;
