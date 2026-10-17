import type { LocationSource } from '../../src/registry/schemas.js';

/** Petalburg Gym v1: a plain hall on the west coast. */
export default {
  id: 'petalburg-gym',
  version: 1,
  name: 'Petalburg Gym',
  blurb: 'A quiet wooden hall where the normal gym still fights under Gen 3 rules.',
  stage: 'meadow',
  palette: {
    sky: '#d8e4c8',
    horizon: '#5a7048',
    ground: '#e6ecd4',
    accent: '#8aaa68',
    ink: '#182014',
  },
  overlays: [],
} satisfies LocationSource;
