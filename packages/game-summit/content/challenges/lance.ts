import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Trainer of the week (slot 0 of 4): Lance. Teams are drawn by role. */
export default {
  id: 'summit-lance',
  version: 1,
  name: "Lance at Dragon's Den",
  blurb: 'Trainer of the week: six drawn by role against Lance and his dragons.',
  series: 'trainer-of-the-week',
  tint: '#dceefa',
  ruleset: 'gen3',
  trainer: 'lance@1',
  location: 'dragons-den@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 0, of: 4 },
} satisfies ChallengeSource;
