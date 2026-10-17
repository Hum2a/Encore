import type { LocationSource } from '../../src/registry/schemas.js';

/** Spikemuth Gym v1: a dark alley stage. */
export default {
  id: 'spikemuth-gym',
  version: 1,
  name: 'Spikemuth Gym',
  blurb: 'A dark alley stage, still the dark gym under Gen 8 rules.',
  stage: 'arena',
  palette: {
    sky: '#3a3444',
    horizon: '#5c5468',
    ground: '#ddd8e4',
    accent: '#7a728c',
    ink: '#141218',
  },
  overlays: [],
} satisfies LocationSource;
