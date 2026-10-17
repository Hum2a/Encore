import type { LocationSource } from '../../src/registry/schemas.js';

/** Cinnabar Gym v1: a quiz hall beside the volcano. */
export default {
  id: 'cinnabar-gym',
  version: 1,
  name: 'Cinnabar Gym',
  blurb: 'A hot hall beside the volcano, built for a fire exhibition.',
  stage: 'arena',
  palette: {
    sky: '#4a3028',
    horizon: '#8a4030',
    ground: '#e8c8a8',
    accent: '#e07040',
    ink: '#1c100c',
  },
  overlays: [{ kind: 'sunlight', intensity: 'medium', reducedMotion: 'static' }],
} satisfies LocationSource;
