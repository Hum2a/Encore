import type { LocationSource } from '../../src/registry/schemas.js';

/** Striaton Gym v1: one cafe shared by Cilan, Chili, and Cress. */
export default {
  id: 'striaton-gym',
  version: 1,
  name: 'Striaton Gym',
  blurb: 'A cafe floor with three counters, still the opening Unova gym under Gen 5 rules.',
  stage: 'meadow',
  palette: {
    sky: '#f0e4cc',
    horizon: '#8d7348',
    ground: '#f6efe0',
    accent: '#c4a36a',
    ink: '#2c2214',
  },
  overlays: [],
} satisfies LocationSource;
