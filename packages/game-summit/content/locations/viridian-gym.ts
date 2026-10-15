import type { LocationSource } from '../../src/registry/schemas.js';

/** Viridian Gym v1: the last gym before the league, Gen 1 rules. */
export default {
  id: 'viridian-gym',
  version: 1,
  name: 'Viridian Gym',
  blurb: 'The last gym on the road to the league, where the old rules still hold.',
  stage: 'arena',
  palette: {
    sky: '#2f3d2c',
    horizon: '#4f6646',
    ground: '#d9d4bd',
    accent: '#8fb35a',
    ink: '#f4f6ee',
  },
  overlays: [],
} satisfies LocationSource;
