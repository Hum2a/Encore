import type { LocationSource } from '../../src/registry/schemas.js';

/** Coumarine Gym v1: a high garden under open sky. */
export default {
  id: 'coumarine-gym',
  version: 1,
  name: 'Coumarine Gym',
  blurb: 'A high garden under open sky, still the grass gym under Gen 6 rules.',
  stage: 'meadow',
  palette: {
    sky: '#a8c898',
    horizon: '#2e5834',
    ground: '#dce8c4',
    accent: '#3e8a48',
    ink: '#101c10',
  },
  overlays: [],
} satisfies LocationSource;
