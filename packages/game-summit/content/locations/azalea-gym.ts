import type { LocationSource } from '../../src/registry/schemas.js';

/** Azalea Gym v1: a slow hall under the well. */
export default {
  id: 'azalea-gym',
  version: 1,
  name: 'Azalea Gym',
  blurb: 'A low hall of shells and slow steps, just past the well.',
  stage: 'meadow',
  palette: {
    sky: '#7a9a62',
    horizon: '#3d5a34',
    ground: '#d7e0c4',
    accent: '#8aaa4a',
    ink: '#14200e',
  },
  overlays: [],
} satisfies LocationSource;
