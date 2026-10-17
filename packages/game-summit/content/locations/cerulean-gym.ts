import type { LocationSource } from '../../src/registry/schemas.js';

/** Cerulean Gym v1: a pool hall on the water. */
export default {
  id: 'cerulean-gym',
  version: 1,
  name: 'Cerulean Gym',
  blurb: 'A poolside gym where the tide is the whole battlefield.',
  stage: 'sea',
  palette: {
    sky: '#7ec4e0',
    horizon: '#2d6f96',
    ground: '#d5e6ef',
    accent: '#3d8fd4',
    ink: '#102433',
  },
  overlays: [],
} satisfies LocationSource;
