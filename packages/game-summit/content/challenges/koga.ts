import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 1): Koga, every Friday. */
export default {
  id: 'summit-koga',
  version: 1,
  name: "Koga's Veil",
  blurb: 'A Gen 1 poison exhibition against Koga: no abilities, no items, one Special stat.',
  series: 'throwback',
  tint: '#eadcf0',
  ruleset: 'gen1',
  trainer: 'koga@1',
  location: 'fuchsia-gym@1',
  pool: 'gen1-kanto@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'weekly', from: '2027-03-01', weekdays: [5] },
} satisfies ChallengeSource;
