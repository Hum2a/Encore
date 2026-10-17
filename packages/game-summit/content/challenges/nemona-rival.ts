import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Nemona, slot 0 of a 4-day rival rotation. */
export default {
  id: 'summit-nemona-rival',
  version: 1,
  name: "Nemona's Open Field",
  blurb: 'A Gen 9 exhibition against Nemona: Terastallizing is not used.',
  series: 'throwback',
  tint: '#d7efe4',
  ruleset: 'gen9',
  trainer: 'nemona@1',
  location: 'cabo-poco@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2028-08-07', days: 1, slot: 0, of: 4 },
} satisfies ChallengeSource;
