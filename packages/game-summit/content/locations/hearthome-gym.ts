import type { LocationSource } from '../../src/registry/schemas.js';

/** Hearthome Gym v1: a contest hall after dark. */
export default {
  id: 'hearthome-gym',
  version: 1,
  name: 'Hearthome Gym',
  blurb: 'A dim contest hall where the ghost gym still dances under Gen 4 rules.',
  stage: 'arena',
  palette: {
    sky: '#3a2848',
    horizon: '#6a4878',
    ground: '#e0d0e4',
    accent: '#b070c0',
    ink: '#160e1c',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
