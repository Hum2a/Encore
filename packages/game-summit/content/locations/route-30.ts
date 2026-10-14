import type { LocationSource } from '../../src/registry/schemas.js';

/** Route 30 v1: tall grass and a bright sky. */
export default {
  id: 'route-30',
  version: 1,
  name: 'Route 30',
  blurb: 'Short grass, a bright sky and a youngster who will battle anyone.',
  stage: 'meadow',
  palette: {
    sky: '#9fd0ee',
    horizon: '#6fb36b',
    ground: '#cfe3a3',
    accent: '#3f7d3a',
    ink: '#16301a',
  },
  overlays: [],
} satisfies LocationSource;
