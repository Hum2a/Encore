import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Trainer of the week (slot 3 of 4): Blue. Teams are drawn by role. */
export default {
  id: 'summit-blue',
  version: 1,
  name: 'Blue at Indigo Plateau',
  blurb: "Trainer of the week: Red's rival wants a rematch.",
  series: 'trainer-of-the-week',
  tint: '#dde6fb',
  ruleset: 'gen3',
  trainer: 'blue@1',
  location: 'indigo-plateau@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 3, of: 4 },
} satisfies ChallengeSource;
