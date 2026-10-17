import type { LocationSource } from '../../src/registry/schemas.js';

/** Driftveil Gym v1: a cargo hall in the cliff. */
export default {
  id: 'driftveil-gym',
  version: 1,
  name: 'Driftveil Gym',
  blurb: 'A cargo hall cut into the cliff, still the ground gym under Gen 5 rules.',
  stage: 'cave',
  palette: {
    sky: '#e0c8a8',
    horizon: '#8a5c38',
    ground: '#f0ddc4',
    accent: '#c47a40',
    ink: '#26180e',
  },
  overlays: [],
} satisfies LocationSource;
