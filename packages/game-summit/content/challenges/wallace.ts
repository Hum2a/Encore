import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Trainer of the week (slot 2 of 4): Wallace. Teams are drawn by role. */
export default {
  id: 'summit-wallace',
  version: 1,
  name: 'Wallace at Sootopolis City',
  blurb: "Trainer of the week: survive Wallace's rain-fed water team.",
  series: 'trainer-of-the-week',
  tint: '#d8f1f0',
  ruleset: 'gen3',
  trainer: 'wallace@1',
  location: 'sootopolis@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 2, of: 4 },
} satisfies ChallengeSource;
