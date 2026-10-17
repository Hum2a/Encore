import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Same weekly slot as v1. `from` keeps the 28-day phase so archive weeks stay on v1. */
export default {
  id: 'summit-wallace',
  version: 3,
  name: 'Wallace at Sootopolis City',
  blurb: "Trainer of the week: survive Wallace's rain-fed water team.",
  series: 'trainer-of-the-week',
  tint: '#d8f1f0',
  ruleset: 'gen3',
  trainer: 'wallace@1',
  location: 'sootopolis@1',
  pool: 'gen3-classic@3',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-01-25', days: 7, slot: 2, of: 4 },
} satisfies ChallengeSource;
