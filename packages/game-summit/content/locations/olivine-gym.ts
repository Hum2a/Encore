import type { LocationSource } from '../../src/registry/schemas.js';

/** Olivine Gym v1: a lighthouse hall. */
export default {
  id: 'olivine-gym',
  version: 1,
  name: 'Olivine Gym',
  blurb: 'A steel hall beside the lighthouse, slow and hard to dent.',
  stage: 'sea',
  palette: {
    sky: '#8aa4b0',
    horizon: '#3a5868',
    ground: '#d8dce0',
    accent: '#7a90a0',
    ink: '#12181c',
  },
  overlays: [],
} satisfies LocationSource;
