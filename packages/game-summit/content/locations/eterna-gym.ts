import type { LocationSource } from '../../src/registry/schemas.js';

/** Eterna Gym v1: a forest hall under the old trees. */
export default {
  id: 'eterna-gym',
  version: 1,
  name: 'Eterna Gym',
  blurb: 'A green hall under old trees, still the grass gym under Gen 4 rules.',
  stage: 'meadow',
  palette: {
    sky: '#b7d4a4',
    horizon: '#3d6840',
    ground: '#dce8c8',
    accent: '#6aaa58',
    ink: '#142010',
  },
  overlays: [],
} satisfies LocationSource;
