import type { LocationSource } from '../../src/registry/schemas.js';

/** Brooklet v1: a tidal pool for the water exhibition. */
export default {
  id: 'brooklet-trial',
  version: 1,
  name: 'Brooklet',
  blurb: 'A tidal pool under the falls, the water trial under Gen 7 rules.',
  stage: 'sea',
  palette: {
    sky: '#c8e8f0',
    horizon: '#2a88a0',
    ground: '#d8ece8',
    accent: '#40b0c8',
    ink: '#102428',
  },
  overlays: [],
} satisfies LocationSource;
