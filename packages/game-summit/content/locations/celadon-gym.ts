import type { LocationSource } from '../../src/registry/schemas.js';

/** Celadon Gym v1: a grass courtyard. */
export default {
  id: 'celadon-gym',
  version: 1,
  name: 'Celadon Gym',
  blurb: 'A planted courtyard where sleep powder hangs in the air.',
  stage: 'meadow',
  palette: {
    sky: '#8fbf7a',
    horizon: '#3d6b45',
    ground: '#d7e6c8',
    accent: '#5a9a4a',
    ink: '#142416',
  },
  overlays: [],
} satisfies LocationSource;
