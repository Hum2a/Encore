import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Throwback (Gen 4): starter lines from Generations 1-4. Same Cynthia weekly
 * slot; archive dates keep earlier versions via schedule resolution.
 */
export default {
  id: 'summit-sinnoh',
  version: 3,
  name: 'Sinnoh League',
  blurb: 'Gen 4 rules against Cynthia: every move is physical or special on its own.',
  series: 'throwback',
  tint: '#ebe2f6',
  ruleset: 'gen4',
  trainer: 'cynthia@1',
  location: 'sinnoh-league@1',
  pool: 'gen4-sinnoh@3',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-01-01', weekdays: [2] },
} satisfies ChallengeSource;
