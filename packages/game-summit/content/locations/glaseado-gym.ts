import type { LocationSource } from '../../src/registry/schemas.js';

/** Glaseado Gym v1: a high hall on the snow peak. */
export default {
  id: 'glaseado-gym',
  version: 1,
  name: 'Glaseado Gym',
  blurb: 'A high hall on the snow peak, still the ice gym under Gen 9 rules.',
  stage: 'snow-peak',
  palette: {
    sky: '#d4e8f4',
    horizon: '#6088a4',
    ground: '#eef4f8',
    accent: '#90c4e0',
    ink: '#101820',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
