import type { LocationSource } from '../../src/registry/schemas.js';

/** Levincia Gym v1: a bright stage by the port. */
export default {
  id: 'levincia-gym',
  version: 1,
  name: 'Levincia Gym',
  blurb: 'A bright stage by the port, still the electric gym under Gen 9 rules.',
  stage: 'arena',
  palette: {
    sky: '#f3e7a4',
    horizon: '#c4a24a',
    ground: '#f7f1d4',
    accent: '#e0c45a',
    ink: '#2a240c',
  },
  overlays: [],
} satisfies LocationSource;
