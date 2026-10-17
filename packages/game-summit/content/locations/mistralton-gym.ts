import type { LocationSource } from '../../src/registry/schemas.js';

/** Mistralton Gym v1: an open field beside the runway. */
export default {
  id: 'mistralton-gym',
  version: 1,
  name: 'Mistralton Gym',
  blurb: 'An open field beside the runway, still the flying gym under Gen 5 rules.',
  stage: 'meadow',
  palette: {
    sky: '#cfe6f6',
    horizon: '#6898b4',
    ground: '#e7f2ea',
    accent: '#78b4d4',
    ink: '#142028',
  },
  overlays: [],
} satisfies LocationSource;
