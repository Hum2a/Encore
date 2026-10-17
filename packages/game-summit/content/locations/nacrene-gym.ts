import type { LocationSource } from '../../src/registry/schemas.js';

/** Nacrene Gym v1: a museum hall on the early Unova road. */
export default {
  id: 'nacrene-gym',
  version: 1,
  name: 'Nacrene Gym',
  blurb: 'A museum hall of old shelves, still the normal gym under Gen 5 rules.',
  stage: 'arena',
  palette: {
    sky: '#e7dcc8',
    horizon: '#7d6a55',
    ground: '#f3ebdf',
    accent: '#b08968',
    ink: '#261c14',
  },
  overlays: [],
} satisfies LocationSource;
