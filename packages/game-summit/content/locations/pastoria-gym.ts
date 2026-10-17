import type { LocationSource } from '../../src/registry/schemas.js';

/** Pastoria Gym v1: a marsh hall beside the Great Marsh. */
export default {
  id: 'pastoria-gym',
  version: 1,
  name: 'Pastoria Gym',
  blurb: 'A wet hall beside the marsh, still the water gym under Gen 4 rules.',
  stage: 'sea',
  palette: {
    sky: '#a8d0c8',
    horizon: '#2e6860',
    ground: '#d4e4dc',
    accent: '#3a98a0',
    ink: '#0e2420',
  },
  overlays: [],
} satisfies LocationSource;
