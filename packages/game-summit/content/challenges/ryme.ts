import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 9): Ryme, slot 5 of an 8-day gym circuit. */
export default {
  id: 'summit-ryme',
  version: 1,
  name: "Ryme's Echo",
  blurb: 'A Gen 9 ghost exhibition against Ryme: Terastallizing is not used.',
  series: 'throwback',
  tint: '#ebe4f4',
  ruleset: 'gen9',
  trainer: 'ryme@1',
  location: 'montenevera-gym@1',
  pool: 'gen9-paldea@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-11-01', days: 1, slot: 5, of: 8 },
} satisfies ChallengeSource;
