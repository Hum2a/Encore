import type { ChallengeSource } from '../../src/registry/schemas.js';

/**
 * Weekend gauntlet (v2): the Indigo League in one run. Lorelei, Bruno,
 * Agatha and Lance, then Champion Blue, with one six. HP and PP carry over;
 * between battles each survivor gets half its max HP back, a fainted Pokémon
 * returns with three quarters (balance: without revives no bot ever won), and
 * statuses clear. Saturdays and Sundays.
 */
export default {
  id: 'summit-gauntlet',
  version: 1,
  name: 'Indigo League Gauntlet',
  blurb: 'The Elite Four, then the Champion, back to back. HP and PP carry over.',
  series: 'gauntlet',
  tint: '#f6e7cf',
  ruleset: 'gen3',
  trainer: 'blue@1',
  location: 'indigo-plateau@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2026-11-07', weekdays: [6, 0] },
  gauntlet: {
    stages: ['lorelei@1', 'bruno@1', 'agatha@1', 'lance@1'],
    restore: 50,
    revive: 75,
  },
} satisfies ChallengeSource;
