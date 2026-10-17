import type { LocationSource } from '../../src/registry/schemas.js';

/** Laverre Gym v1: a soft arena in the fog. */
export default {
  id: 'laverre-gym',
  version: 1,
  name: 'Laverre Gym',
  blurb: 'A soft arena in the fog, still the fairy gym under Gen 6 rules.',
  stage: 'arena',
  palette: {
    sky: '#e0d0e4',
    horizon: '#806888',
    ground: '#f0e4ee',
    accent: '#d090c0',
    ink: '#201018',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
