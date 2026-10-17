import type { LocationSource } from '../../src/registry/schemas.js';

/** Shalour Gym v1: a bright arena above the tower. */
export default {
  id: 'shalour-gym',
  version: 1,
  name: 'Shalour Gym',
  blurb: 'A bright arena above the tower, still the fighting gym under Gen 6 rules.',
  stage: 'arena',
  palette: {
    sky: '#f0d0c0',
    horizon: '#8a4030',
    ground: '#f4e4d8',
    accent: '#d06040',
    ink: '#24100c',
  },
  overlays: [],
} satisfies LocationSource;
