import type { LocationSource } from '../../src/registry/schemas.js';

/** Icirrus Gym v1: a frozen hall at the north end of Unova. */
export default {
  id: 'icirrus-gym',
  version: 1,
  name: 'Icirrus Gym',
  blurb: 'A frozen hall at the north end of Unova, still the ice gym under Gen 5 rules.',
  stage: 'snow-peak',
  palette: {
    sky: '#d7e7f4',
    horizon: '#6e90a8',
    ground: '#f4f7f8',
    accent: '#9ec8e0',
    ink: '#121820',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
