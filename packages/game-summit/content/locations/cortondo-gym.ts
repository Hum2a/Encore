import type { LocationSource } from '../../src/registry/schemas.js';

/** Cortondo Gym v1: an olive hall at the start of the Paldea road. */
export default {
  id: 'cortondo-gym',
  version: 1,
  name: 'Cortondo Gym',
  blurb: 'A low hall of olive trees and shells, still the bug gym under Gen 9 rules.',
  stage: 'meadow',
  palette: {
    sky: '#c5d6a8',
    horizon: '#5d7344',
    ground: '#e7efd4',
    accent: '#8aaa55',
    ink: '#1a2410',
  },
  overlays: [],
} satisfies LocationSource;
