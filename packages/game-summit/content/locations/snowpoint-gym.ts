import type { LocationSource } from '../../src/registry/schemas.js';

/** Snowpoint Gym v1: an ice hall at the north end of Sinnoh. */
export default {
  id: 'snowpoint-gym',
  version: 1,
  name: 'Snowpoint Gym',
  blurb: 'A cold hall at the north road, still the ice gym under Gen 4 rules.',
  stage: 'snow-peak',
  palette: {
    sky: '#d4e4f0',
    horizon: '#60809a',
    ground: '#eef3f6',
    accent: '#88c0dc',
    ink: '#101820',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
