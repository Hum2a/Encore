import type { LocationSource } from '../../src/registry/schemas.js';

/** Motostoke Gym v1: a sunlit forge stadium. */
export default {
  id: 'motostoke-gym',
  version: 1,
  name: 'Motostoke Gym',
  blurb: 'A stadium forge, still the fire gym under Gen 8 rules.',
  stage: 'arena',
  palette: {
    sky: '#f2c4a0',
    horizon: '#7a3828',
    ground: '#f0d4c0',
    accent: '#e07040',
    ink: '#2c120c',
  },
  overlays: [{ kind: 'sunlight', intensity: 'medium', reducedMotion: 'static' }],
} satisfies LocationSource;
