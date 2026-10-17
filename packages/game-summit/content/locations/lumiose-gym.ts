import type { LocationSource } from '../../src/registry/schemas.js';

/** Lumiose Gym v1: a lit arena in the prism city. */
export default {
  id: 'lumiose-gym',
  version: 1,
  name: 'Lumiose Gym',
  blurb: 'A lit arena in the prism tower city, still the electric gym under Gen 6 rules.',
  stage: 'arena',
  palette: {
    sky: '#f4e8a8',
    horizon: '#b09020',
    ground: '#f0ecc8',
    accent: '#e0c030',
    ink: '#24200c',
  },
  overlays: [],
} satisfies LocationSource;
