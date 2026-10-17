import type { LocationSource } from '../../src/registry/schemas.js';

/** Nimbasa Gym v1: a show floor under the lights. */
export default {
  id: 'nimbasa-gym',
  version: 1,
  name: 'Nimbasa Gym',
  blurb: 'A bright show floor under the lights, still the electric gym under Gen 5 rules.',
  stage: 'arena',
  palette: {
    sky: '#f8efb8',
    horizon: '#c4a030',
    ground: '#f6f0d4',
    accent: '#e6c24a',
    ink: '#2a220c',
  },
  overlays: [],
} satisfies LocationSource;
