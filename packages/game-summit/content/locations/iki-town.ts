import type { LocationSource } from '../../src/registry/schemas.js';

/** Iki Town v1: a sea shore for the rival exhibitions. */
export default {
  id: 'iki-town',
  version: 1,
  name: 'Iki Town',
  blurb: 'A festival shore at the start of the island, under Gen 7 rules.',
  stage: 'sea',
  palette: {
    sky: '#f6e7c8',
    horizon: '#3a90a8',
    ground: '#f0e2c4',
    accent: '#e07058',
    ink: '#1c2430',
  },
  overlays: [],
} satisfies LocationSource;
