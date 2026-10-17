import type { LocationSource } from '../../src/registry/schemas.js';

/** Pewter Gym v1: a rock hall under the old rules. */
export default {
  id: 'pewter-gym',
  version: 1,
  name: 'Pewter Gym',
  blurb: 'A stone hall where the first gym still fights under Gen 1 rules.',
  stage: 'cave',
  palette: {
    sky: '#3a342c',
    horizon: '#5c5348',
    ground: '#c4b8a4',
    accent: '#8a9a6a',
    ink: '#f4efe6',
  },
  overlays: [],
} satisfies LocationSource;
