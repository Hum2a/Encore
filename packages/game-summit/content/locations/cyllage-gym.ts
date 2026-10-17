import type { LocationSource } from '../../src/registry/schemas.js';

/** Cyllage Gym v1: a cliff cave of wet stone. */
export default {
  id: 'cyllage-gym',
  version: 1,
  name: 'Cyllage Gym',
  blurb: 'A cliff cave of wet stone, still the rock gym under Gen 6 rules.',
  stage: 'cave',
  palette: {
    sky: '#b8c4d0',
    horizon: '#4a5868',
    ground: '#d8dce4',
    accent: '#8a98a8',
    ink: '#141820',
  },
  overlays: [],
} satisfies LocationSource;
