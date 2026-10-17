import type { LocationSource } from '../../src/registry/schemas.js';

/** Saffron Gym v1: a quiet psychic room. */
export default {
  id: 'saffron-gym',
  version: 1,
  name: 'Saffron Gym',
  blurb: 'A quiet room where Special, not muscle, decides the fight.',
  stage: 'arena',
  palette: {
    sky: '#3d3350',
    horizon: '#6a5878',
    ground: '#e4d8c8',
    accent: '#c45a7a',
    ink: '#1c1420',
  },
  overlays: [],
} satisfies LocationSource;
