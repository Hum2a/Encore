import type { LocationSource } from '../../src/registry/schemas.js';

/** Postwick v1: the Galar hometown meadow. */
export default {
  id: 'postwick',
  version: 1,
  name: 'Postwick',
  blurb: 'A green hometown meadow, the first field under Gen 8 rules.',
  stage: 'meadow',
  palette: {
    sky: '#b7d4ef',
    horizon: '#7eae6a',
    ground: '#d5e7b4',
    accent: '#c4a36a',
    ink: '#1c2e18',
  },
  overlays: [],
} satisfies LocationSource;
