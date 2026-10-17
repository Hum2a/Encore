import type { LocationSource } from '../../src/registry/schemas.js';

/** Sunyshore Gym v1: an electric hall by the lighthouse. */
export default {
  id: 'sunyshore-gym',
  version: 1,
  name: 'Sunyshore Gym',
  blurb: 'A bright hall beside the lighthouse, still the electric gym under Gen 4 rules.',
  stage: 'sea',
  palette: {
    sky: '#f4e8a0',
    horizon: '#c8a030',
    ground: '#e8e4d0',
    accent: '#e0c040',
    ink: '#24200c',
  },
  overlays: [],
} satisfies LocationSource;
