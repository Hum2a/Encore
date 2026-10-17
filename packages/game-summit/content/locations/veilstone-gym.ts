import type { LocationSource } from '../../src/registry/schemas.js';

/** Veilstone Gym v1: a fighting hall in the city. */
export default {
  id: 'veilstone-gym',
  version: 1,
  name: 'Veilstone Gym',
  blurb: 'A plain city hall where the fighting gym still trains under Gen 4 rules.',
  stage: 'arena',
  palette: {
    sky: '#e4d0c0',
    horizon: '#7a5848',
    ground: '#efe0d4',
    accent: '#c07050',
    ink: '#241410',
  },
  overlays: [],
} satisfies LocationSource;
