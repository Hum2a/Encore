import type { ChallengeSource } from '../../src/registry/schemas.js';

export default {
  id: 'summit-wallace-rain',
  version: 2,
  name: "Wallace's Rain Dance",
  blurb: 'Rain from the opening turn against Wallace. Plan around boosted Water moves.',
  series: 'weekly-twist',
  ruleset: 'gen3',
  trainer: 'wallace@1',
  location: 'sootopolis@1',
  pool: 'gen3-expanded@2',
  teamStrategy: { kind: 'role-balanced', n: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [{ kind: 'startingWeather', weather: 'raindance' }],
  schedule: { kind: 'daily', from: '2026-12-01' },
} satisfies ChallengeSource;
