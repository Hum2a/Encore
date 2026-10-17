import type { LocationSource } from '../../src/registry/schemas.js';

/** Turffield Gym v1: a grass pitch at the start of the Galar road. */
export default {
  id: 'turffield-gym',
  version: 1,
  name: 'Turffield Gym',
  blurb: 'A wool field and a grass pitch, still the first Galar gym under Gen 8 rules.',
  stage: 'meadow',
  palette: {
    sky: '#d4ecc8',
    horizon: '#6a8a48',
    ground: '#e7f0d4',
    accent: '#7aaa58',
    ink: '#1a2414',
  },
  overlays: [],
} satisfies LocationSource;
