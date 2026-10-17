import type { LocationSource } from '../../src/registry/schemas.js';

/** Vast Poni Canyon v1: a deep cave for the ground exhibition. */
export default {
  id: 'poni-canyon',
  version: 1,
  name: 'Vast Poni Canyon',
  blurb: 'A deep canyon cut, the ground kahuna stop under Gen 7 rules.',
  stage: 'cave',
  palette: {
    sky: '#e0d0b0',
    horizon: '#8a6840',
    ground: '#e8d8b8',
    accent: '#c09050',
    ink: '#24180c',
  },
  overlays: [],
} satisfies LocationSource;
