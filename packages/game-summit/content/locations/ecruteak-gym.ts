import type { LocationSource } from '../../src/registry/schemas.js';

/** Ecruteak Gym v1: a dim dance hall. */
export default {
  id: 'ecruteak-gym',
  version: 1,
  name: 'Ecruteak Gym',
  blurb: 'A dim hall where the next switch is hard to see.',
  stage: 'arena',
  palette: {
    sky: '#3a3048',
    horizon: '#5c4a68',
    ground: '#d8c8dc',
    accent: '#9a78b0',
    ink: '#160e1c',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
