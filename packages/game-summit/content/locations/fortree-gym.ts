import type { LocationSource } from '../../src/registry/schemas.js';

/** Fortree Gym v1: a high hall in the canopy. */
export default {
  id: 'fortree-gym',
  version: 1,
  name: 'Fortree Gym',
  blurb: 'A tree-top hall where the flying gym still fights under Gen 3 rules.',
  stage: 'meadow',
  palette: {
    sky: '#b8d4e8',
    horizon: '#3a6880',
    ground: '#d4e4c8',
    accent: '#68a0c0',
    ink: '#102028',
  },
  overlays: [],
} satisfies LocationSource;
