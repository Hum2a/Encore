import type { LocationSource } from '../../src/registry/schemas.js';

/** Ballonlea Gym v1: a fogged fairy wood. */
export default {
  id: 'ballonlea-gym',
  version: 1,
  name: 'Ballonlea Gym',
  blurb: 'A glowing wood where the fairy gym still dances under Gen 8 rules.',
  stage: 'meadow',
  palette: {
    sky: '#f0d4ec',
    horizon: '#a07098',
    ground: '#f6e8f2',
    accent: '#e090c8',
    ink: '#2a1424',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
