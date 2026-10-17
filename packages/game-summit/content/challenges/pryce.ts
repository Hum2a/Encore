import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 2): Pryce, slot 6 of an 8-day gym circuit. */
export default {
  id: 'summit-pryce',
  version: 1,
  name: "Pryce's Frost",
  blurb: 'A Gen 2 ice exhibition against Pryce: split special stats, no abilities.',
  series: 'throwback',
  tint: '#d8e8f4',
  ruleset: 'gen2',
  trainer: 'pryce@1',
  location: 'mahogany-gym@1',
  pool: 'gen2-johto@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-04-12', days: 1, slot: 6, of: 8 },
} satisfies ChallengeSource;
