import type { LocationSource } from '../../src/registry/schemas.js';

/** Lush Jungle v1: a green meadow for the grass exhibition. */
export default {
  id: 'lush-trial',
  version: 1,
  name: 'Lush Jungle',
  blurb: 'A thick green meadow, the grass trial under Gen 7 rules.',
  stage: 'meadow',
  palette: {
    sky: '#c8e8c0',
    horizon: '#3a7848',
    ground: '#e4f0d4',
    accent: '#58a858',
    ink: '#142014',
  },
  overlays: [],
} satisfies LocationSource;
