import type { LocationSource } from '../../src/registry/schemas.js';

/** Cianwood Gym v1: a cliff hall above the water. */
export default {
  id: 'cianwood-gym',
  version: 1,
  name: 'Cianwood Gym',
  blurb: 'A cliff hall above the water, built for a straight fight.',
  stage: 'sea',
  palette: {
    sky: '#6a98b8',
    horizon: '#2a5878',
    ground: '#d4c8b0',
    accent: '#c47848',
    ink: '#101820',
  },
  overlays: [],
} satisfies LocationSource;
