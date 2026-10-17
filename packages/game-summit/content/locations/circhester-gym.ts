import type { LocationSource } from '../../src/registry/schemas.js';

/** Circhester Gym v1: one snow stadium for the rock and ice exhibitions. */
export default {
  id: 'circhester-gym',
  version: 1,
  name: 'Circhester Gym',
  blurb: 'A snow stadium on the Galar road, shared by the rock and ice exhibitions.',
  stage: 'snow-peak',
  palette: {
    sky: '#d8e8f4',
    horizon: '#607898',
    ground: '#f2f6f8',
    accent: '#7eb4d4',
    ink: '#101820',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
