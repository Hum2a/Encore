import type { LocationSource } from '../../src/registry/schemas.js';

/** Opelucid Gym v1: a columned hall for Drayden's dragons. */
export default {
  id: 'opelucid-gym',
  version: 1,
  name: 'Opelucid Gym',
  blurb: 'A stone hall of old columns, still the dragon gym under Gen 5 rules.',
  stage: 'cave',
  palette: {
    sky: '#c9d2dc',
    horizon: '#556575',
    ground: '#e4e8ec',
    accent: '#6d8ea6',
    ink: '#14181e',
  },
  overlays: [],
} satisfies LocationSource;
