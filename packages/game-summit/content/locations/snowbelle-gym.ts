import type { LocationSource } from '../../src/registry/schemas.js';

/** Snowbelle Gym v1: a snow hall at the end of the road. */
export default {
  id: 'snowbelle-gym',
  version: 1,
  name: 'Snowbelle Gym',
  blurb: 'A snow hall at the end of the road, still the ice gym under Gen 6 rules.',
  stage: 'snow-peak',
  palette: {
    sky: '#c5d8ea',
    horizon: '#4e6e88',
    ground: '#e7f0f6',
    accent: '#7eb4d4',
    ink: '#0e1822',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
