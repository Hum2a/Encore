import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Throwback (Gen 6): Olympia, slot 6 of an 8-day gym circuit. */
export default {
  id: 'summit-olympia',
  version: 1,
  name: "Olympia's Gaze",
  blurb:
    'A Gen 6 psychic exhibition against Olympia: Fairy is a type, and each move is physical or special on its own.',
  series: 'throwback',
  tint: '#e4d8f4',
  ruleset: 'gen6',
  trainer: 'olympia@1',
  location: 'anistar-gym@1',
  pool: 'gen6-kalos@1',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'rotation', from: '2027-08-09', days: 1, slot: 6, of: 8 },
} satisfies ChallengeSource;
