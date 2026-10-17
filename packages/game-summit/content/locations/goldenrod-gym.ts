import type { LocationSource } from '../../src/registry/schemas.js';

/** Goldenrod Gym v1: a bright city floor. */
export default {
  id: 'goldenrod-gym',
  version: 1,
  name: 'Goldenrod Gym',
  blurb: 'A bright city floor where a plain hit is the whole plan.',
  stage: 'arena',
  palette: {
    sky: '#c4a24a',
    horizon: '#8a6a28',
    ground: '#f0e2b8',
    accent: '#e0b040',
    ink: '#241c08',
  },
  overlays: [],
} satisfies LocationSource;
