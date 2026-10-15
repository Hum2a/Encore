import type { ChallengeSource } from '../../src/registry/schemas.js';

export default {
  id: 'summit-steven-draft',
  version: 1,
  name: "Steven's Draft",
  blurb: 'Draft six from nine in an expanded pool, then face Steven.',
  series: 'draft',
  ruleset: 'gen3',
  trainer: 'steven@1',
  location: 'granite-cave@1',
  pool: 'gen3-expanded@1',
  teamStrategy: { kind: 'draft', offer: 9, pick: 6 },
  level: 100,
  teamSize: 6,
  modifiers: [],
  schedule: { kind: 'daily', from: '2026-11-16' },
} satisfies ChallengeSource;
