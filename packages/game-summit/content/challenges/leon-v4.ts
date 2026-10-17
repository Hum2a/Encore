import type { ChallengeSource } from '../../src/registry/schemas.js';

/** World Tour draft. The pool now has a final starter from every generation. */
export default {
  id: 'summit-leon',
  version: 4,
  name: 'Stadium draft',
  blurb:
    'Face Leon with a roster spanning all nine generations. Gen 9 singles, with Encore exhibition teams.',
  series: 'draft',
  tint: '#dcece7',
  ruleset: 'gen9',
  trainer: 'leon@1',
  location: 'wyndon-stadium@1',
  pool: 'gen9-world-tour@4',
  teamStrategy: { kind: 'draft', offer: 9, pick: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2027-02-01' },
} satisfies ChallengeSource;
