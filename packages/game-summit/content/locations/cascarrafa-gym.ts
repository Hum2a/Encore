import type { LocationSource } from '../../src/registry/schemas.js';

/** Cascarrafa Gym v1: a wet plaza over the water. */
export default {
  id: 'cascarrafa-gym',
  version: 1,
  name: 'Cascarrafa Gym',
  blurb: 'A wet plaza over the water, still the water gym under Gen 9 rules.',
  stage: 'sea',
  palette: {
    sky: '#c5e4f2',
    horizon: '#4a88a4',
    ground: '#e4f2f6',
    accent: '#6eb4d0',
    ink: '#102028',
  },
  overlays: [],
} satisfies LocationSource;
