import type { LocationSource } from '../../src/registry/schemas.js';

/** Hulbury Gym v1: a harbour floor on the Galar coast. */
export default {
  id: 'hulbury-gym',
  version: 1,
  name: 'Hulbury Gym',
  blurb: 'A harbour gym where the water is the whole floor.',
  stage: 'sea',
  palette: {
    sky: '#b7dcee',
    horizon: '#3a7090',
    ground: '#dceaf2',
    accent: '#4a98c4',
    ink: '#102430',
  },
  overlays: [],
} satisfies LocationSource;
