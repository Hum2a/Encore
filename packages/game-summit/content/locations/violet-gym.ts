import type { LocationSource } from '../../src/registry/schemas.js';

/** Violet Gym v1: a bird hall on the first Johto road. */
export default {
  id: 'violet-gym',
  version: 1,
  name: 'Violet Gym',
  blurb: 'A high hall where the first Johto gym still fights under Gen 2 rules.',
  stage: 'meadow',
  palette: {
    sky: '#8eb7d4',
    horizon: '#4d6e8a',
    ground: '#d5e2c8',
    accent: '#6a8fbf',
    ink: '#14202c',
  },
  overlays: [],
} satisfies LocationSource;
