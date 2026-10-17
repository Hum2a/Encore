import type { LocationSource } from '../../src/registry/schemas.js';

/** Montenevera Gym v1: a cold hall above the snow line. */
export default {
  id: 'montenevera-gym',
  version: 1,
  name: 'Montenevera Gym',
  blurb: 'A cold hall above the snow line, still the ghost gym under Gen 9 rules.',
  stage: 'snow-peak',
  palette: {
    sky: '#d8d4ea',
    horizon: '#6a6488',
    ground: '#eeeaf4',
    accent: '#a89ad0',
    ink: '#16141e',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
