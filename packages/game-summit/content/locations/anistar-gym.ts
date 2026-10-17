import type { LocationSource } from '../../src/registry/schemas.js';

/** Anistar Gym v1: a sundial arena after dusk. */
export default {
  id: 'anistar-gym',
  version: 1,
  name: 'Anistar Gym',
  blurb: 'A sundial arena after dusk, still the psychic gym under Gen 6 rules.',
  stage: 'arena',
  palette: {
    sky: '#c8c0e8',
    horizon: '#504878',
    ground: '#e4e0f0',
    accent: '#7870c0',
    ink: '#14101c',
  },
  overlays: [],
} satisfies LocationSource;
