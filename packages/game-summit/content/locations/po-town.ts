import type { LocationSource } from '../../src/registry/schemas.js';

/** Po Town v1: a boarded arena for the dark exhibition. */
export default {
  id: 'po-town',
  version: 1,
  name: 'Po Town',
  blurb: 'A boarded town arena, the dark kahuna stop under Gen 7 rules.',
  stage: 'arena',
  palette: {
    sky: '#c8c4d4',
    horizon: '#4a4860',
    ground: '#e0dce8',
    accent: '#706888',
    ink: '#16141c',
  },
  overlays: [],
} satisfies LocationSource;
