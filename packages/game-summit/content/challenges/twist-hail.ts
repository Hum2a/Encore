import type { ChallengeSource } from '../../src/registry/schemas.js';

/** Weekly twist (slot 4 of 5). */
export default {
  id: 'summit-hail',
  version: 1,
  name: "Red's Blizzard",
  blurb: 'Weekly twist: the battle starts in hail. Ice types shrug it off.',
  series: 'weekly-twist',
  tint: '#e4f3fb',
  ruleset: 'gen3',
  trainer: 'red@1',
  location: 'mt-silver@1',
  pool: 'gen3-classic@1',
  teamStrategy: { kind: 'random-n', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [{ kind: 'startingWeather', weather: 'hail' }],
  schedule: { kind: 'rotation', from: '2026-11-02', days: 7, slot: 4, of: 5 },
} satisfies ChallengeSource;
