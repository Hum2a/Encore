import type { LocationSource } from '../../src/registry/schemas.js';

/** Artazon Gym v1: a garden floor of sculptures and vines. */
export default {
  id: 'artazon-gym',
  version: 1,
  name: 'Artazon Gym',
  blurb: 'A garden floor of sculptures and vines, still the grass gym under Gen 9 rules.',
  stage: 'meadow',
  palette: {
    sky: '#b7d4c4',
    horizon: '#3f6b52',
    ground: '#e4f0e2',
    accent: '#6aaa78',
    ink: '#122018',
  },
  overlays: [],
} satisfies LocationSource;
